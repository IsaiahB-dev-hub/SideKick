"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/data";
import { requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { setupOrderFor } from "@/lib/setup-orders";
import { cleanIntake, cleanSetupStatus } from "@/lib/setup-service";

export type IntakeResult = { error?: string; saved?: boolean };

/** The pro's answers for their done-for-you setup, from Settings. Can be sent again to update them. */
export async function saveSetupIntakeAction(_prev: IntakeResult, form: FormData): Promise<IntakeResult> {
  const { business } = await requireOwner();
  const order = await setupOrderFor(business.id);
  if (!order) return { error: "We couldn't find your setup order. DM us on Instagram and we'll sort it out." };
  const clean = cleanIntake((id) => form.get(id));
  if ("error" in clean) return { error: clean.error };
  const { error } = await createAdminClient()
    .from("setup_orders")
    .update({ intake: clean.intake, intake_at: new Date().toISOString() })
    .eq("id", order.id);
  if (error) {
    console.error("setup intake: save failed", error);
    return { error: "Couldn't save that. Try again in a minute, or DM us on Instagram." };
  }
  revalidatePath("/app/settings");
  return { saved: true };
}

/** Owner dashboard: move a setup order along (new, in progress, done, refunded). */
export async function setSetupStatusAction(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const status = cleanSetupStatus(form.get("status"));
  const { error } = await createAdminClient()
    .from("setup_orders")
    .update({ status, done_at: status === "done" ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) console.error("setup: status update failed", error);
  revalidatePath("/admin");
}
