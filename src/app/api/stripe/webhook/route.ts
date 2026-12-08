import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { refreshPaymentsStatus, refreshStaffPaymentsStatus, stripe, syncSubscription } from "@/lib/stripe";
import { finalizeCheckout, releaseHold } from "@/lib/payments";
import { recordSetupOrder } from "@/lib/setup-orders";

// Stripe tells us here when payments finish, checkouts expire and plans change.
// Two webhook destinations can point here: one for your own account (plans) and one
// for connected accounts (deposits). Each has its own signing secret.
function verify(body: string, sig: string): Stripe.Event | null {
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET].filter(Boolean) as string[];
  for (const secret of secrets) {
    try {
      return stripe().webhooks.constructEvent(body, sig, secret);
    } catch {}
  }
  return null;
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const event = verify(body, req.headers.get("stripe-signature") ?? "");
  if (!event) return NextResponse.json({ error: "bad signature" }, { status: 400 });

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.metadata?.kind === "booking" && event.account) await finalizeCheckout(session.id, event.account);
        // SideKick plans only ever live on SideKick's own Stripe account. A pro's connected
        // account can make its own subscriptions, so those must never change a plan here.
        if (!event.account && session.mode === "subscription" && session.subscription) {
          const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
          await syncSubscription(await stripe().subscriptions.retrieve(id));
        }
        // Done-for-you setup (on its own, or added to a plan checkout). Only on SideKick's own account.
        if (!event.account && session.metadata?.setup === "1") await recordSetupOrder(session);
        break;
      }
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        const id = session.metadata?.appointment_id;
        if (session.metadata?.kind === "booking" && id) await releaseHold(id);
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        if (!event.account) await syncSubscription(event.data.object as Stripe.Subscription);
        break;
      case "account.updated": {
        // A connected account changed (for example, finished onboarding). Mark it for a status refresh.
        const acct = event.account ?? (event.data.object as { id?: string }).id;
        if (acct) {
          const db = createAdminClient();
          const { data: b } = await db.from("businesses").select("id, stripe_account_id").eq("stripe_account_id", acct).maybeSingle();
          if (b) await refreshPaymentsStatus(b);
          // Or a barber's own account.
          const { data: st } = await db.from("staff").select("id, stripe_account_id").eq("stripe_account_id", acct).maybeSingle();
          if (st) await refreshStaffPaymentsStatus(st);
        }
        break;
      }
    }
  } catch (e) {
    console.error("webhook handling failed", event.type, e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
