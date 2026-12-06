"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { dollarsToCents } from "@/lib/money";

export type CostResult = { error?: string; ok?: boolean };

const NEEDS_UPDATE = "Run supabase-update-13-costs.sql in Supabase first, then try again.";
const isId = (v: unknown) => /^[0-9a-f-]{36}$/i.test(String(v ?? ""));

function fields(form: FormData) {
  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const note = String(form.get("note") ?? "").trim().slice(0, 120);
  const monthly_cents = Math.min(100_000_000, dollarsToCents(String(form.get("monthly") ?? "0")));
  return { name, note, monthly_cents };
}

/** Owner dashboard: save one monthly cost (new when there's no id). */
export async function saveCostAction(_prev: CostResult, form: FormData): Promise<CostResult> {
  await requireAdmin();
  const f = fields(form);
  if (!f.name) return { error: "Give it a name." };
  const db = createAdminClient();
  const id = form.get("id");
  const res = isId(id)
    ? await db.from("admin_costs").update(f).eq("id", String(id))
    : await db.from("admin_costs").insert({ ...f, sort: 100 });
  if (res.error) {
    console.error("costs: save failed", res.error);
    return { error: /admin_costs/.test(res.error.message) ? NEEDS_UPDATE : "Couldn't save that. Try again." };
  }
  revalidatePath("/admin");
  return { ok: true };
}

/** Owner dashboard: remove a monthly cost. */
export async function deleteCostAction(form: FormData) {
  await requireAdmin();
  const id = form.get("id");
  if (!isId(id)) return;
  const { error } = await createAdminClient().from("admin_costs").delete().eq("id", String(id));
  if (error) console.error("costs: delete failed", error);
  revalidatePath("/admin");
}
