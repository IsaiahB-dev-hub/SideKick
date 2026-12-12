"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/env";
import { cleanPrivacyRequest, PRIVACY_KINDS, PRIVACY_PER_EMAIL_HOUR, PRIVACY_PER_HOUR, privacyRequestText } from "@/lib/privacy-request";

export type PrivacyResult = { error?: string; sent?: boolean };

const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Public "privacy request" form: no sign-in needed. Saves to the support inbox and emails the owner. */
export async function sendPrivacyRequestAction(_prev: PrivacyResult, form: FormData): Promise<PrivacyResult> {
  if (String(form.get("company") ?? "")) return { sent: true }; // bot filled the hidden box: pretend it worked
  const r = cleanPrivacyRequest(Object.fromEntries(form));
  if ("error" in r) return { error: r.error };

  const db = createAdminClient();
  const since = new Date(Date.now() - 3600e3).toISOString();
  const [mine, all] = await Promise.all([
    db.from("support_messages").select("id", { count: "exact", head: true }).eq("topic", "privacy").eq("email", r.email).gte("created_at", since),
    db.from("support_messages").select("id", { count: "exact", head: true }).eq("topic", "privacy").gte("created_at", since),
  ]);
  if (mine.error || all.error) {
    console.error("privacy: count failed", mine.error || all.error);
    return { error: "This form isn't working right now. DM us on Instagram @sidekickbooking and we'll help." };
  }
  if ((mine.count ?? 0) >= PRIVACY_PER_EMAIL_HOUR || (all.count ?? 0) >= PRIVACY_PER_HOUR) {
    return { error: "We already have your request. We'll reply by email soon." };
  }

  const message = privacyRequestText(r);
  const { error } = await db.from("support_messages").insert({
    email: r.email,
    name: r.name,
    business_name: r.pro,
    topic: "privacy",
    message,
  });
  if (error) {
    console.error("privacy: save failed", error);
    return { error: "Couldn't send that. Try again in a minute, or DM us on Instagram @sidekickbooking." };
  }

  if (isEmailConfigured() && process.env.ADMIN_EMAILS) {
    const kind = PRIVACY_KINDS.find((k) => k.id === r.kind)!.label;
    const inbox = `${siteUrl()}/admin/details#support`;
    await Promise.all(
      process.env.ADMIN_EMAILS.split(/[\s,]+/).filter(Boolean).map((to) =>
        sendEmail(
          {
            to,
            subject: `Privacy request: ${kind}`,
            text: `${message}\n\nOpen the support inbox: ${inbox}`,
            html: `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b1815;max-width:560px"><p style="white-space:pre-wrap;margin:0">${h(message)}</p><p style="margin:16px 0"><a href="${h(inbox)}">Open the support inbox</a></p></div>`,
          },
          { replyTo: r.email },
        ),
      ),
    );
  }
  return { sent: true };
}
