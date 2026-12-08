import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { cleanDeviceToken } from "@/lib/push-core";
import { PUSH_COOKIE } from "@/lib/push-cookie";

// The iPhone app calls this after the pro allows notifications (POST) or turns them off (DELETE).
// Body: { "token": "<Apple device token>" }. Only for a signed-in pro, from the app itself.

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function readToken(req: NextRequest) {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return null;
  try {
    const body = (await req.json()) as { token?: unknown };
    return cleanDeviceToken(body?.token);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured) return json({ error: "not ready" }, 503);
  const token = await readToken(req);
  if (!token) return json({ error: "bad token" }, 400);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "sign in first" }, 401);
  // Upsert by token: if this phone was signed in as someone else before, it now belongs to this login only.
  const { error } = await createAdminClient()
    .from("push_devices")
    .upsert({ token, user_id: user.id, platform: "ios", last_seen_at: new Date().toISOString() }, { onConflict: "token" });
  if (error) {
    console.error("push register failed", error.message);
    return json({ error: "couldn't save" }, 500);
  }
  const res = json({ ok: true });
  // Remembered so signing out can stop alerts to this phone.
  res.cookies.set(PUSH_COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 400 });
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!isSupabaseConfigured) return json({ ok: true });
  const token = (await readToken(req)) ?? cleanDeviceToken(req.cookies.get(PUSH_COOKIE)?.value);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (token && user) await createAdminClient().from("push_devices").delete().eq("token", token).eq("user_id", user.id);
  const res = json({ ok: true });
  res.cookies.delete(PUSH_COOKIE);
  return res;
}
