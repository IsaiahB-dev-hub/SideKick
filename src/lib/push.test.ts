import { describe, expect, it } from "vitest";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { apnsJwt, apnsPayload, bookingPush, cleanDeviceToken, firstName, isDeadToken } from "./push-core";

describe("bookingPush", () => {
  const f = { client: "Jordan Lee", service: "Fade", when: "Fri, Dec 18 at 2:30 PM", day: "2026-12-18", appointmentId: "abc" };
  it("says who booked, what and when, with first name only", () => {
    const m = bookingPush("booked", f);
    expect(m.title).toBe("New booking");
    expect(m.body).toBe("Jordan booked Fade, Fri, Dec 18 at 2:30 PM.");
    expect(m.body).not.toContain("Lee");
    expect(m.url).toBe("/app?day=2026-12-18&appt=abc");
  });
  it("covers cancels and moves", () => {
    expect(bookingPush("cancelled", f).body).toBe("Jordan cancelled Fade, Fri, Dec 18 at 2:30 PM.");
    expect(bookingPush("cancelled", f).url).toBe("/app?day=2026-12-18");
    expect(bookingPush("moved", f).title).toBe("Booking moved");
  });
  it("falls back when there's no name", () => {
    expect(firstName("  ")).toBe("A client");
  });
  it("builds Apple's payload", () => {
    expect(apnsPayload({ title: "a", body: "b", url: "/app" })).toEqual({ aps: { alert: { title: "a", body: "b" }, sound: "default" }, url: "/app" });
  });
});

describe("apnsJwt", () => {
  it("signs an ES256 token Apple can check", () => {
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
    const t = apnsJwt(pem, "KEY123", "TEAM456", 1_800_000_000);
    const [h, c, s] = t.split(".");
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "ES256", kid: "KEY123" });
    expect(JSON.parse(Buffer.from(c, "base64url").toString())).toEqual({ iss: "TEAM456", iat: 1_800_000_000 });
    const ok = verify("sha256", Buffer.from(`${h}.${c}`), { key: createPublicKey(publicKey.export({ type: "spki", format: "pem" })), dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"));
    expect(ok).toBe(true);
  });
});

describe("tokens", () => {
  it("only keeps hex device tokens", () => {
    expect(cleanDeviceToken("ABCDEF0123456789abcdef0123456789")).toBe("abcdef0123456789abcdef0123456789");
    expect(cleanDeviceToken("'; drop table")).toBeNull();
    expect(cleanDeviceToken("")).toBeNull();
  });
  it("forgets tokens Apple says are dead", () => {
    expect(isDeadToken(410, "Unregistered")).toBe(true);
    expect(isDeadToken(400, "BadDeviceToken")).toBe(true);
    expect(isDeadToken(429, "TooManyRequests")).toBe(false);
  });
});
