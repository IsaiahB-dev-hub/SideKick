import { createPrivateKey, sign } from "node:crypto";
import type { EmailKind } from "@/lib/email";

/** What a pro sees on their lock screen. Short on purpose: client first name, service, time. */
export type PushMessage = { title: string; body: string; url: string };

const TITLE: Record<EmailKind, string> = {
  booked: "New booking",
  cancelled: "Booking cancelled",
  moved: "Booking moved",
};

/** Only the first name goes on the lock screen, since other people can see a phone's lock screen. */
export function firstName(name: string) {
  return (name || "").trim().split(/\s+/)[0] || "A client";
}

export function bookingPush(kind: EmailKind, f: { client: string; service: string; when: string; day: string; appointmentId: string }): PushMessage {
  const who = firstName(f.client);
  const body =
    kind === "cancelled"
      ? `${who} cancelled ${f.service}, ${f.when}.`
      : kind === "moved"
        ? `${who} moved ${f.service} to ${f.when}.`
        : `${who} booked ${f.service}, ${f.when}.`;
  const url = kind === "cancelled" ? `/app?day=${f.day}` : `/app?day=${f.day}&appt=${f.appointmentId}`;
  return { title: TITLE[kind], body, url };
}

/** The JSON Apple delivers to the phone. `url` is where the app opens when the alert is tapped. */
export function apnsPayload(m: PushMessage) {
  return { aps: { alert: { title: m.title, body: m.body }, sound: "default" }, url: m.url };
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/** The signed token Apple asks for on every push (ES256, from the .p8 key made in the Apple Developer site). */
export function apnsJwt(keyPem: string, keyId: string, teamId: string, nowSec = Math.floor(Date.now() / 1000)) {
  const head = b64url(JSON.stringify({ alg: "ES256", kid: keyId }));
  const claims = b64url(JSON.stringify({ iss: teamId, iat: nowSec }));
  const key = createPrivateKey(keyPem.replace(/\\n/g, "\n"));
  const sig = sign("sha256", Buffer.from(`${head}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `${head}.${claims}.${b64url(sig)}`;
}

/** Apple says this token will never work again, so it should be forgotten. */
export function isDeadToken(status: number, reason: string | undefined) {
  return status === 410 || (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic"));
}

/** Device tokens are hex strings. Anything else is refused before it reaches the database. */
export function cleanDeviceToken(t: unknown): string | null {
  const s = String(t ?? "").trim().toLowerCase();
  return /^[0-9a-f]{32,200}$/.test(s) ? s : null;
}
