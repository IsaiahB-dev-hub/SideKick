"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkManyChatToken, dmsAllowed } from "@/lib/manychat-server";
import { DEFAULT_BOOKED_TAG, newApiKey } from "@/lib/manychat";

const PAGE = "/app/grow/dm";

function done(msg: string, kind: "ok" | "err" = "ok"): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?${kind === "ok" ? "dm" : "dmerr"}=${encodeURIComponent(msg)}#dm`);
}

function friendly(msg: string) {
  return /manychat_connections|schema cache|manychat_subscriber_id/i.test(msg)
    ? "DM booking isn't set up in the database yet. Run the ManyChat SQL update in Supabase first."
    : `Couldn't save (${msg.slice(0, 160)}).`;
}

async function allowed() {
  const s = await requireBusiness();
  if (!(await dmsAllowed(s.business))) done("DM booking is part of the Pro, Shop and Elite plans.", "err");
  return s;
}

/** Turns on DM booking: makes this person's connection key. */
export async function connectManyChatAction() {
  const { business: b, me } = await allowed();
  const db = createAdminClient();
  const { error } = await db
    .from("manychat_connections")
    .upsert({ staff_id: me.id, business_id: b.id, api_key: newApiKey(randomBytes) }, { onConflict: "staff_id", ignoreDuplicates: true });
  if (error) done(friendly(error.message), "err");
  done("DM booking is on. Follow the steps below in ManyChat.");
}

/** Makes a new key. The old URL stops working right away. */
export async function newManyChatKeyAction() {
  const { me } = await allowed();
  const { error } = await createAdminClient().from("manychat_connections").update({ api_key: newApiKey(randomBytes) }).eq("staff_id", me.id);
  if (error) done(friendly(error.message), "err");
  done("New URL made. Paste it into ManyChat: the old one has stopped working.");
}

/** Saves (or clears) the ManyChat API key used to tag clients who book. */
export async function saveManyChatTokenAction(form: FormData) {
  const { me } = await allowed();
  const token = String(form.get("token") ?? "").trim().slice(0, 300);
  const tag = String(form.get("tag") ?? "").trim().slice(0, 60) || DEFAULT_BOOKED_TAG;
  const db = createAdminClient();
  if (!token && !form.get("clear")) {
    // Left blank: keep the saved key, just update the tag.
    const { error } = await db.from("manychat_connections").update({ booked_tag: tag }).eq("staff_id", me.id);
    if (error) done(friendly(error.message), "err");
    done(`Saved. The tag is "${tag}".`);
  }
  if (!token) {
    const { error } = await db.from("manychat_connections").update({ mc_token: "", mc_page_name: "", booked_tag: tag }).eq("staff_id", me.id);
    if (error) done(friendly(error.message), "err");
    done("Saved. Clients won't be tagged in ManyChat.");
  }
  const check = await checkManyChatToken(token);
  if (!check.ok) done(`ManyChat said: ${check.error}`, "err");
  const { error } = await db.from("manychat_connections").update({ mc_token: token, mc_page_name: check.name, booked_tag: tag }).eq("staff_id", me.id);
  if (error) done(friendly(error.message), "err");
  done(`Connected to ${check.name || "your ManyChat"}. Clients who book from a DM get the "${tag}" tag.`);
}

/** Turns DM booking off for this person. */
export async function disconnectManyChatAction() {
  const { me } = await requireBusiness();
  const { error } = await createAdminClient().from("manychat_connections").delete().eq("staff_id", me.id);
  if (error) done(friendly(error.message), "err");
  done("DM booking is off. ManyChat can't reach your SideKick anymore.");
}
