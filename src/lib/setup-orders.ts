import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/env";
import { money } from "@/lib/money";
import { SETUP_SERVICE, type Intake, type SetupStatus } from "@/lib/setup-service";

export type SetupOrder = {
  id: string;
  business_id: string | null;
  email: string;
  business_name: string;
  handle: string;
  plan: string;
  amount_cents: number;
  status: SetupStatus;
  intake: Intake;
  intake_at: string | null;
  created_at: string;
  done_at: string | null;
};

const COLS = "id, business_id, email, business_name, handle, plan, amount_cents, status, intake, intake_at, created_at, done_at";

/** True when a finished Checkout included the done-for-you setup and it's paid. */
export function isPaidSetupSession(session: Stripe.Checkout.Session) {
  return (
    session.metadata?.setup === "1" &&
    !!session.metadata?.business_id &&
    session.status === "complete" &&
    (session.payment_status === "paid" || session.payment_status === "no_payment_required")
  );
}

/**
 * Saves a setup order from a finished Checkout (once per checkout, so the webhook and the
 * return to Settings can both call it) and emails the owner the first time. Never throws.
 */
export async function recordSetupOrder(session: Stripe.Checkout.Session) {
  if (!isPaidSetupSession(session)) return;
  try {
    const db = createAdminClient();
    const businessId = session.metadata!.business_id;
    const { data: b } = await db.from("businesses").select("business_name, handle, plan, owner_id").eq("id", businessId).maybeSingle();
    // A setup bought on its own is the whole amount (less any sales tax, which isn't SideKick's money);
    // bought with a plan, it's the setup line (list price).
    const amount =
      session.mode === "payment" && session.amount_total != null
        ? session.amount_total - (session.total_details?.amount_tax ?? 0)
        : SETUP_SERVICE.price * 100;
    const row = {
      business_id: businessId,
      user_id: session.metadata?.user_id || b?.owner_id || null,
      email: session.customer_details?.email || session.customer_email || "",
      business_name: b?.business_name ?? "",
      handle: b?.handle ?? "",
      plan: session.metadata?.plan || b?.plan || "",
      amount_cents: amount,
      stripe_session_id: session.id,
    };
    const { data, error } = await db.from("setup_orders").upsert(row, { onConflict: "stripe_session_id", ignoreDuplicates: true }).select("id");
    if (error) {
      console.error("setup order: save failed", error);
      return;
    }
    if (data?.length) await tellOwner(row.business_name, row.email, row.amount_cents);
  } catch (e) {
    console.error("setup order failed", e);
  }
}

async function tellOwner(shop: string, email: string, cents: number) {
  if (!isEmailConfigured() || !process.env.ADMIN_EMAILS) return;
  const to = process.env.ADMIN_EMAILS.split(/[\s,]+/).filter(Boolean);
  const link = `${siteUrl()}/admin?tab=sales#setup`;
  const text = [`${shop || "A pro"} (${email}) bought done-for-you setup for ${money(cents)}.`, "", `See their answers and mark progress: ${link}`].join("\n");
  await Promise.all(
    to.map((addr) =>
      sendEmail(
        {
          to: addr,
          subject: `New setup order: ${shop || email}`,
          text,
          html: `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b1815">${text
            .split("\n")
            .map((l) => `<p style="margin:0 0 8px">${l.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)}</p>`)
            .join("")}</div>`,
        },
        { replyTo: email || undefined },
      ),
    ),
  );
}

/** The newest setup order for a shop, or null. Returns null (not an error) if the SQL update isn't run yet. */
export async function setupOrderFor(businessId: string): Promise<SetupOrder | null> {
  const { data, error } = await createAdminClient().from("setup_orders").select(COLS).eq("business_id", businessId).neq("status", "refunded").order("created_at", { ascending: false }).limit(1);
  if (error) return null;
  return (data?.[0] as SetupOrder | undefined) ?? null;
}

/** Every setup order, newest first, for the owner dashboard. Throws if the table isn't there yet. */
export async function loadSetupOrders(): Promise<SetupOrder[]> {
  const { data, error } = await createAdminClient().from("setup_orders").select(COLS).order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as SetupOrder[];
}

/** Show the quiet "Want us to set this up for you?" link: owners who haven't bought setup and aren't on Elite. */
export async function showSetupOffer(b: { id: string; plan: string; subscription_status: string }, isOwner: boolean) {
  if (!isOwner) return false;
  if (b.plan === "elite" && ["active", "trialing", "past_due"].includes(b.subscription_status)) return false;
  return !(await setupOrderFor(b.id));
}
