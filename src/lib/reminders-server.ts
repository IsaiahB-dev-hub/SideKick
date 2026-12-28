import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { canTakeBookings } from "@/lib/access";
import { isEmailConfigured } from "@/lib/email";
import { sendReminder } from "@/lib/notify";
import { shouldRemindNow } from "@/lib/reminders";

type Candidate = { id: string; starts_at: string; timezone: string; cancel_window_hours: number; handle: string; subscription_status: string };

/** Stop starting new emails after this long, so the run ends before the function's 60-second limit. */
const TIME_BUDGET_MS = 40e3;
/** Resend allows 10 requests a second. Leave room for booking confirmations. */
const GAP_MS = 200;

/** Emails every client whose reminder is due. Anything that doesn't go out is tried again next run. */
export async function sendDueReminders(db: SupabaseClient) {
  const out: { due: number; sent: number; failed: number; error?: string } = { due: 0, sent: 0, failed: 0 };
  if (!isEmailConfigured()) return { ...out, error: "email is not set up" };
  const { data, error } = await db.rpc("reminder_candidates");
  if (error) {
    console.error("reminder list failed", error.message);
    return { ...out, error: "could not load bookings" };
  }
  const started = Date.now();
  const due = ((data ?? []) as Candidate[]).filter((a) => canTakeBookings(a) && shouldRemindNow(a, started));
  out.due = due.length;
  for (const a of due) {
    if (Date.now() - started > TIME_BUDGET_MS) break;
    const { data: mine, error: claimError } = await db.rpc("claim_reminder", { aid: a.id, start_time: a.starts_at });
    if (claimError) console.error("reminder claim failed", claimError.message);
    if (mine !== true) continue;
    const r = await sendReminder(db, a.id, a.starts_at);
    if (r === "sent") out.sent++;
    else out.failed++;
    if (r === "retry" || r === "limited") {
      // Didn't go out: let the next run try again.
      const { error: undo } = await db.from("appointments").update({ reminded_for: null }).eq("id", a.id).eq("reminded_for", a.starts_at);
      if (undo) console.error("reminder release failed", undo.message);
    }
    // Over the email limit: more tries now would only fail too.
    if (r === "limited") break;
    await new Promise((ok) => setTimeout(ok, GAP_MS));
  }
  if (out.failed || out.sent) console.log("reminders", JSON.stringify(out));
  return out;
}
