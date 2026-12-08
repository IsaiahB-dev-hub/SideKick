import "server-only";
import { connect } from "node:http2";
import { createAdminClient } from "@/lib/supabase/admin";
import { apnsJwt, apnsPayload, isDeadToken, type PushMessage } from "@/lib/push-core";

/**
 * Push alerts to the SideKick iPhone app through Apple (APNs).
 * Needs APNS_KEY_ID, APNS_TEAM_ID and APNS_PRIVATE_KEY (the .p8 file's text) in Vercel.
 * APNS_BUNDLE_ID defaults to the app's id. Set APNS_SANDBOX=1 only for apps run straight from Xcode.
 */
const KEY_ID = process.env.APNS_KEY_ID ?? "";
const TEAM_ID = process.env.APNS_TEAM_ID ?? "";
const KEY = process.env.APNS_PRIVATE_KEY ?? "";
const BUNDLE_ID = process.env.APNS_BUNDLE_ID || "com.sidekickbooking.app";
const HOST = process.env.APNS_SANDBOX === "1" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";

export const isPushConfigured = Boolean(KEY_ID && TEAM_ID && KEY);

// Apple wants the same token reused for up to an hour, and refuses new ones made too often.
let cached: { jwt: string; at: number } | null = null;
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  if (!cached || now - cached.at > 45 * 60) cached = { jwt: apnsJwt(KEY, KEY_ID, TEAM_ID, now), at: now };
  return cached.jwt;
}

function sendOne(session: ReturnType<typeof connect>, token: string, body: string): Promise<{ status: number; reason?: string }> {
  return new Promise((resolve) => {
    const req = session.request({
      ":method": "POST",
      ":path": `/3/device/${token}`,
      authorization: `bearer ${jwt()}`,
      "apns-topic": BUNDLE_ID,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    });
    let status = 0;
    let data = "";
    req.setEncoding("utf8");
    req.on("response", (h) => (status = Number(h[":status"]) || 0));
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      let reason: string | undefined;
      try {
        reason = data ? (JSON.parse(data) as { reason?: string }).reason : undefined;
      } catch {}
      resolve({ status, reason });
    });
    req.on("error", () => resolve({ status: 0 }));
    req.setTimeout(8000, () => {
      req.close();
      resolve({ status: 0, reason: "timeout" });
    });
    req.end(body);
  });
}

/** Sends one alert to every phone this login has the app on. Never throws. */
export async function pushToUser(userId: string | null | undefined, m: PushMessage) {
  if (!isPushConfigured || !userId) return;
  try {
    const db = createAdminClient();
    const { data } = await db.from("push_devices").select("token").eq("user_id", userId).eq("platform", "ios");
    const tokens = (data ?? []).map((r) => r.token as string);
    if (!tokens.length) return;
    const session = connect(HOST);
    session.on("error", (e) => console.error("apns connection failed", e));
    try {
      const body = JSON.stringify(apnsPayload(m));
      const results = await Promise.all(tokens.map((t) => sendOne(session, t, body)));
      const dead = tokens.filter((_, i) => isDeadToken(results[i].status, results[i].reason));
      if (dead.length) await db.from("push_devices").delete().in("token", dead);
      results.forEach((r) => {
        if (r.status !== 200 && !isDeadToken(r.status, r.reason)) console.error("apns push failed", r.status, r.reason);
      });
    } finally {
      session.close();
    }
  } catch (e) {
    console.error("push failed", e);
  }
}
