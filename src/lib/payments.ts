import "server-only";
import { notifyBooking } from "@/lib/notify";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { canTakePayments, isStripeConfigured, stripe } from "@/lib/stripe";
import { depositFor } from "@/lib/money";
import { after } from "next/server";
import { tagBookedInManyChat } from "@/lib/manychat-server";
import type { Appointment, Business, Service, Staff } from "@/lib/types";

/** How long a time slot stays held while the client pays. Stripe's minimum checkout life is 30 minutes. */
export const HOLD_MINUTES = 30;

export type PaymentPlan = { mode: "payment" | "setup" | null; depositCents: number };

/** A Stripe account that can be paid: the shop's or one barber's (same two fields on both). */
export type Payee = Pick<Business, "stripe_account_id" | "stripe_payments_status">;

/**
 * Whose Stripe account takes this barber's deposits and no-show fees.
 * The owner always uses the shop's account. Other barbers use their own,
 * unless the owner set the shop to collect everything.
 */
export function payeeFor(b: Business, staff: Pick<Staff, "role" | "stripe_account_id" | "stripe_payments_status"> | null | undefined): Payee {
  if (!staff || staff.role === "owner" || b.payments_mode === "shop") return b;
  return staff;
}

/** What a client has to do at booking: pay a deposit, save a card, or nothing (pay at the shop). */
export function paymentPlan(b: Business, svc: Pick<Service, "price_cents" | "pay_option">, payee: Payee = b): PaymentPlan {
  if (svc.pay_option === "shop" || !canTakePayments(payee)) return { mode: null, depositCents: 0 };
  const dep = depositFor(svc.price_cents, b);
  if (dep >= 50) return { mode: "payment", depositCents: dep }; // Stripe's minimum charge is $0.50
  if (b.card_on_file) return { mode: "setup", depositCents: 0 };
  return { mode: null, depositCents: 0 };
}

/** Starts Stripe Checkout on the pro's own Stripe account (a direct charge: SideKick takes nothing). */
export async function startCheckout(opts: {
  business: Business;
  payee: Payee;
  service: Pick<Service, "name">;
  appointment: Pick<Appointment, "id" | "manage_token">;
  plan: PaymentPlan;
  client: { name: string; phone: string; email: string };
  siteUrl: string;
}) {
  const { business: b, appointment: a, plan, client, siteUrl } = opts;
  const accountId = opts.payee.stripe_account_id!;
  const acct = { stripeAccount: accountId };
  const s = stripe();
  const customer = await s.customers.create(
    { name: client.name, phone: client.phone || undefined, email: client.email || undefined, metadata: { sidekick_appointment: a.id } },
    acct,
  );
  const metadata = { kind: "booking", appointment_id: a.id, business_id: b.id };
  const common = {
    customer: customer.id,
    metadata,
    expires_at: Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60 + 60,
    success_url: `${siteUrl}/b/${a.manage_token}?paid=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl}/b/${a.manage_token}?checkout=cancelled`,
  };
  const session =
    plan.mode === "payment"
      ? await s.checkout.sessions.create(
          {
            ...common,
            mode: "payment",
            line_items: [
              {
                quantity: 1,
                price_data: { currency: "usd", unit_amount: plan.depositCents, product_data: { name: `Deposit: ${opts.service.name}`, description: `Comes off your total at ${b.business_name}` } },
              },
            ],
            payment_intent_data: { setup_future_usage: "off_session", metadata, description: `Deposit for ${opts.service.name}` },
          },
          acct,
        )
      : await s.checkout.sessions.create(
          { ...common, mode: "setup", currency: "usd", setup_intent_data: { metadata } },
          acct,
        );
  await createAdminClient()
    .from("appointments")
    .update({ stripe_checkout_session_id: session.id, stripe_customer_id: customer.id, stripe_account_id: accountId })
    .eq("id", a.id);
  return session.url!;
}

/** Marks a booking paid once Stripe says checkout is complete. Safe to call more than once. */
export async function finalizeCheckout(sessionId: string, accountId: string) {
  const db = createAdminClient();
  const { data: appt } = await db.from("appointments").select("*").eq("stripe_checkout_session_id", sessionId).maybeSingle();
  if (!appt || (appt.status !== "pending" && appt.status !== "cancelled")) return appt as Appointment | null;
  if (appt.status === "cancelled" && appt.deposit_status !== "none") return appt as Appointment;

  const s = stripe();
  const session = await s.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent", "setup_intent"] }, { stripeAccount: accountId });
  if (session.metadata?.appointment_id !== appt.id) return appt as Appointment;
  const paid = session.status === "complete" && (session.payment_status === "paid" || session.payment_status === "no_payment_required");
  if (!paid) return appt as Appointment;

  const pi = session.payment_intent as Stripe.PaymentIntent | null;
  const si = session.setup_intent as Stripe.SetupIntent | null;
  const pm = (pi?.payment_method ?? si?.payment_method ?? null) as string | Stripe.PaymentMethod | null;
  const patch = {
    status: "booked",
    hold_expires_at: null,
    deposit_status: pi ? "paid" : "none",
    deposit_cents: pi ? pi.amount_received || pi.amount : 0,
    card_saved: !!pm,
    stripe_payment_intent_id: pi?.id ?? null,
    stripe_payment_method_id: typeof pm === "string" ? pm : pm?.id ?? null,
  };
  const { data, error } = await db.from("appointments").update(patch).eq("id", appt.id).in("status", ["pending", "cancelled"]).select("*").maybeSingle();
  if (error?.code === "23P01" && pi) {
    // The hold ran out and someone else took the time. Give the money back.
    await s.refunds.create({ payment_intent: pi.id, reason: "requested_by_customer" }, { stripeAccount: accountId });
    await db.from("appointments").update({ status: "cancelled", deposit_status: "refunded", stripe_payment_intent_id: pi.id }).eq("id", appt.id);
    return { ...(appt as Appointment), status: "cancelled", deposit_status: "refunded" } as Appointment;
  }
  // A DM booking just became real: tag the client in the pro's ManyChat.
  if (data?.manychat_subscriber_id) after(() => tagBookedInManyChat(data as Appointment));
  // Only the call that actually confirmed the booking sends the emails.
  if (data) await notifyBooking(appt.id, "booked");
  return (data as Appointment | null) ?? (appt as Appointment);
}

/** Lets go of a time held for a checkout that was abandoned. */
export async function releaseHold(appointmentId: string) {
  await createAdminClient().from("appointments").update({ status: "cancelled", deposit_status: "none" }).eq("id", appointmentId).eq("status", "pending");
}

/** The Stripe account that took this booking's payment (older bookings: the shop's). */
function accountOf(a: Pick<Appointment, "stripe_account_id">, b: Pick<Business, "stripe_account_id">) {
  return a.stripe_account_id ?? b.stripe_account_id;
}

export async function refundDeposit(a: Appointment, b: Pick<Business, "stripe_account_id">) {
  const account = accountOf(a, b);
  if (a.deposit_status !== "paid" || !a.stripe_payment_intent_id || !account) return { ok: true };
  try {
    await stripe().refunds.create({ payment_intent: a.stripe_payment_intent_id }, { stripeAccount: account });
    await createAdminClient().from("appointments").update({ deposit_status: "refunded" }).eq("id", a.id);
    return { ok: true };
  } catch (e) {
    console.error("refund failed", e);
    return { ok: false };
  }
}

/** Keeps the deposit as a late-cancel or no-show fee. */
export async function keepDeposit(a: Appointment) {
  if (a.deposit_status !== "paid") return;
  await createAdminClient().from("appointments").update({ deposit_status: "kept", fee_cents: a.deposit_cents }).eq("id", a.id);
}

/** No-show fee still owed after the deposit, in cents. */
export function noShowBalance(a: Pick<Appointment, "price_cents" | "deposit_cents" | "deposit_status">, b: Pick<Business, "no_show_pct">) {
  const fee = Math.round((a.price_cents * b.no_show_pct) / 100);
  const dep = a.deposit_status === "paid" || a.deposit_status === "kept" ? a.deposit_cents : 0;
  return Math.max(0, fee - dep);
}

/** Charges the rest of the no-show fee to the saved card. */
export async function chargeNoShow(a: Appointment, b: Business): Promise<{ ok: boolean; message: string }> {
  const db = createAdminClient();
  await keepDeposit(a);
  const kept = a.deposit_status === "paid" || a.deposit_status === "kept" ? a.deposit_cents : 0;
  const owed = noShowBalance(a, b);
  if (owed < 50) {
    await db.from("appointments").update({ no_show_charge_status: "not_needed", fee_cents: kept }).eq("id", a.id);
    return { ok: true, message: kept ? "Deposit kept as the no-show fee." : "No fee to charge." };
  }
  const account = accountOf(a, b);
  if (!a.stripe_payment_method_id || !a.stripe_customer_id || !account || !isStripeConfigured) {
    await db.from("appointments").update({ fee_cents: kept }).eq("id", a.id);
    return { ok: false, message: "No saved card for this client, so the fee can't be charged." };
  }
  try {
    const pi = await stripe().paymentIntents.create(
      {
        amount: owed,
        currency: "usd",
        customer: a.stripe_customer_id,
        payment_method: a.stripe_payment_method_id,
        off_session: true,
        confirm: true,
        description: `No-show fee: ${a.service_name}`,
        metadata: { kind: "no_show", appointment_id: a.id, business_id: b.id },
      },
      { stripeAccount: account, idempotencyKey: `noshow-${a.id}-${a.no_show_charge_status === "failed" ? Date.now() : "first"}` },
    );
    const ok = pi.status === "succeeded";
    await db.from("appointments").update({ no_show_charge_status: ok ? "charged" : "failed", fee_cents: kept + (ok ? owed : 0) }).eq("id", a.id);
    return { ok, message: ok ? "No-show fee charged." : "The card needs the client to confirm, so the fee wasn't charged." };
  } catch (e) {
    console.error("no-show charge failed", e);
    await db.from("appointments").update({ no_show_charge_status: "failed", fee_cents: kept }).eq("id", a.id);
    return { ok: false, message: "The card was declined, so the fee wasn't charged." };
  }
}
