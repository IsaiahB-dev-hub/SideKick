"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { clientKey, existingKeys, MAX_IMPORT, type ImportClient } from "@/lib/client-import";
import { digitsOnly } from "@/lib/text";

export type ImportResult = { error?: string; added?: number; already?: number };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

const withoutAddedBy = (r: Record<string, unknown>) => {
  const copy = { ...r };
  delete copy.added_by;
  return copy;
};

const missingColumn = (msg: string) => /added_by|schema cache|column/i.test(msg);

/** Adds the clients the pro picked from their old app's export. Skips anyone already in SideKick. */
export async function importClientsAction(_prev: ImportResult, form: FormData): Promise<ImportResult> {
  const { supabase, business: b, me } = await requireBusiness();
  let list: ImportClient[];
  try {
    const raw = JSON.parse(String(form.get("clients") ?? "[]"));
    if (!Array.isArray(raw)) throw new Error();
    list = raw.slice(0, MAX_IMPORT).map((c) => ({
      name: str(c?.name, 80),
      phone: str(c?.phone, 30),
      email: str(c?.email, 120).toLowerCase(),
      notes: typeof c?.notes === "string" ? c.notes.trim().slice(0, 2000) : "",
    }));
  } catch {
    return { error: "Couldn't read that list. Try picking the file again." };
  }
  list = list.filter((c) => c.name);
  if (!list.length) return { error: "There's no one to add. Check that the name column is right." };

  // Everyone already in this business, so nobody is added twice.
  const known = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("clients").select("name, phone_digits, email").eq("business_id", b.id).range(from, from + 999);
    if (error) return { error: `Couldn't check your current clients (${error.message.slice(0, 160)}).` };
    for (const c of data ?? []) for (const k of existingKeys(c)) known.add(k);
    if (!data || data.length < 1000) break;
  }

  const rows: Record<string, unknown>[] = [];
  let already = 0;
  for (const c of list) {
    const key = clientKey(c);
    if (known.has(key)) {
      already++;
      continue;
    }
    known.add(key);
    const digits = digitsOnly(c.phone);
    rows.push({ business_id: b.id, name: c.name, phone: c.phone, phone_digits: digits.length >= 7 ? digits : "", email: c.email, notes: c.notes, added_by: me.id });
  }

  let added = 0;
  let withAddedBy = true;
  for (let i = 0; i < rows.length; i += 500) {
    let chunk = rows.slice(i, i + 500);
    if (!withAddedBy) chunk = chunk.map(withoutAddedBy);
    let { error } = await supabase.from("clients").insert(chunk);
    if (error && withAddedBy && missingColumn(error.message)) {
      // The database update for imports hasn't been run yet. Import anyway.
      withAddedBy = false;
      chunk = chunk.map(withoutAddedBy);
      ({ error } = await supabase.from("clients").insert(chunk));
    }
    if (error && error.code === "23505") {
      // Someone booked while we imported: add the rest one by one and skip the clash.
      for (const r of chunk) {
        const one = await supabase.from("clients").insert(r);
        if (one.error) already++;
        else added++;
      }
      continue;
    }
    if (error) {
      revalidatePath("/app/clients");
      return { error: `Added ${added} clients, then something went wrong (${error.message.slice(0, 160)}). Try the same file again: anyone already added is skipped.`, added, already };
    }
    added += chunk.length;
  }
  revalidatePath("/app/clients");
  return { added, already };
}

/** Removes a client who has never had an appointment (for example a wrong import). Clients with history are kept. */
export async function deleteClientAction(form: FormData) {
  const { supabase, business: b } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const { count } = await supabase.from("appointments").select("id", { count: "exact", head: true }).eq("client_id", id);
  if (count) redirect(`/app/clients/${id}?err=history`);
  await supabase.from("clients").delete().eq("id", id).eq("business_id", b.id);
  revalidatePath("/app/clients");
  redirect("/app/clients");
}
