"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, siteUrl } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { PUSH_COOKIE } from "@/lib/push-cookie";
import { cleanDeviceToken } from "@/lib/push-core";

export type FormState = { error?: string; message?: string } | undefined;


const NOT_READY = "SideKick isn't connected to its database yet. Follow SETUP.md to add your Supabase keys.";

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_READY };
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message === "Email not confirmed" ? "Check your email and tap the confirm link first." : "That email and password don't match." };
  redirect(safeNext(form.get("next")));
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_READY };
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid email." };
  if (password.length < 8) return { error: "Use at least 8 characters for your password." };
  const h = await headers();
  const origin = h.get("origin") || siteUrl();
  // Barbers joining a shop come back to their join link; everyone else sets up their shop.
  const nextRaw = String(form.get("next") ?? "");
  const next = /^\/join\/[a-f0-9]{48}$/.test(nextRaw) ? nextRaw : "/onboarding";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { error: error.message };
  if (data.session) redirect(next);
  return { message: `Almost there. We sent a confirm link to ${email}. Open it on this device to finish.` };
}

export async function signOut() {
  const supabase = await createClient();
  // Signed out in the iPhone app: stop booking alerts to this phone.
  const jar = await cookies();
  const token = cleanDeviceToken(jar.get(PUSH_COOKIE)?.value);
  if (token) {
    try {
      await createAdminClient().from("push_devices").delete().eq("token", token);
    } catch (e) {
      console.error("push unregister failed", e);
    }
    jar.delete(PUSH_COOKIE);
  }
  await supabase.auth.signOut();
  redirect("/login");
}

/** Emails a reset link. Always says the same thing, so nobody can learn who has an account. */
export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_READY };
  const email = String(form.get("email") ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid email." };
  const h = await headers();
  const origin = h.get("origin") || siteUrl();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/reset-password")}` });
  if (error && /rate|too many/i.test(error.message)) return { error: "Too many tries. Wait a minute, then try again." };
  return { message: `If ${email} has a SideKick account, a reset link is on its way. Open it on this device.` };
}

/** Sets a new password for the person who just opened a reset link. */
export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: NOT_READY };
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters for your password." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "That reset link has expired. Ask for a new one." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: /different|same/i.test(error.message) ? "Pick a password you haven't used before." : "Couldn't save that password. Try again." };
  redirect("/app");
}
