"use server";

import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/data";
import { requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanSupportMessage, SUPPORT_PER_HOUR, topicLabel } from "@/lib/support";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/env";

export type SupportResult = { error?: string; sent?: boolean };

const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** "Send us a message" from Help & support. Saves it for the owner dashboard and emails the owner if email is set up. */
export async function sendSupportMessageAction(_prev: SupportResult, form: FormData): Promise<SupportResult> {
  const { user, business, me } = await requireBusiness();
  const clean = cleanSupportMessage(form.get("topic"), form.get("message"));
  if ("error" in clean) return { error: clean.error };

  const db = createAdminClient();
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count, error: countErr } = await db.from("support_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if (countErr) {
    console.error("support: count failed", countErr);
    return { error: "Messages aren't set up yet. DM us on Instagram for now." };
  }
  if ((count ?? 0) >= SUPPORT_PER_HOUR) return { error: "You've sent a few messages in the last hour. We'll get back to you soon, or DM us on Instagram." };

  const row = {
    business_id: business.id,
    user_id: user.id,
    email: user.email ?? "",
    name: me.name || business.pro_name || "",
    business_name: business.business_name,
    handle: business.handle,
    topic: clean.topic,
    message: clean.message,
  };
  const { error } = await db.from("support_messages").insert(row);
  if (error) {
    console.error("support: save failed", error);
    return { error: "Couldn't send that. Try again in a minute, or DM us on Instagram." };
  }

  // Let the owner know by email, only when booking emails are already set up (Resend).
  if (isEmailConfigured() && process.env.ADMIN_EMAILS) {
    const to = process.env.ADMIN_EMAILS.split(/[\s,]+/).filter(Boolean);
    const lines = [`${row.name || "A pro"} at ${row.business_name} (${row.email})`, `Topic: ${topicLabel(row.topic)}`, "", row.message];
    const inbox = `${siteUrl()}/admin/details#support`;
    await Promise.all(
      to.map((addr) =>
        sendEmail(
          {
            to: addr,
            subject: `Support: ${topicLabel(row.topic)} from ${row.business_name}`,
            text: [...lines, "", `Open the support inbox: ${inbox}`].join("\n"),
            html: `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b1815;max-width:560px">${lines
              .map((l) => `<p style="margin:0 0 8px;white-space:pre-wrap">${h(l)}</p>`)
              .join("")}<p style="margin:16px 0"><a href="${h(inbox)}">Open the support inbox</a></p></div>`,
          },
          { replyTo: row.email || undefined },
        ),
      ),
    );
  }
  return { sent: true };
}

/** Owner dashboard: mark a support message done, or open it again. */
export async function setSupportStatusAction(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  const status = form.get("status") === "done" ? "done" : "open";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { error } = await createAdminClient()
    .from("support_messages")
    .update({ status, done_at: status === "done" ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) console.error("support: status update failed", error);
  revalidatePath("/admin", "layout");
}
