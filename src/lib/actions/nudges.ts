"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { dmsAllowed } from "@/lib/manychat-server";

const isId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/.test(s);

/** Remembers that the pro opened a text for this client, so they aren't messaged twice in a row. */
export async function logNudgeAction(clientId: string, kind: "rebook" | "gap"): Promise<{ id?: string }> {
  const { supabase, business: b, me } = await requireBusiness();
  if (!isId(clientId) || (kind !== "rebook" && kind !== "gap") || !(await dmsAllowed(b))) return {};
  // Row level security: only a client on this shop's list can be found here.
  const { data: c } = await supabase.from("clients").select("id").eq("id", clientId).eq("business_id", b.id).maybeSingle();
  if (!c) return {};
  const { data } = await supabase.from("client_nudges").insert({ business_id: b.id, staff_id: me.id, client_id: clientId, kind }).select("id").single();
  return { id: data?.id as string | undefined };
}

/** "I didn't send it": forgets the message so the client shows up again. */
export async function undoNudgeAction(id: string): Promise<{ ok: boolean }> {
  const { supabase, me } = await requireBusiness();
  if (!isId(id)) return { ok: false };
  const { error } = await supabase.from("client_nudges").delete().eq("id", id).eq("staff_id", me.id);
  return { ok: !error };
}

async function setStop(clientId: string, stop: boolean) {
  const { supabase, business: b } = await requireBusiness();
  if (!isId(clientId)) return false;
  const { error } = await supabase.from("clients").update({ no_nudges_at: stop ? new Date().toISOString() : null }).eq("id", clientId).eq("business_id", b.id);
  return !error;
}

/** The client asked not to get these messages. Takes effect in both lists right away. */
export async function stopNudgesAction(clientId: string): Promise<{ ok: boolean }> {
  return { ok: await setStop(clientId, true) };
}

/** The switch on the client's own page. */
export async function setNudgesAction(form: FormData) {
  const id = String(form.get("id") ?? "");
  const ok = await setStop(id, form.get("stop") === "1");
  revalidatePath(`/app/clients/${id}`);
  redirect(`/app/clients/${isId(id) ? id : ""}?${ok ? "saved=1" : "err=nudges"}`);
}
