import { BackLink } from "@/components/BackLink";
import Link from "next/link";
import type { Metadata } from "next";
import { requireBusiness } from "@/lib/data";
import { signOut } from "@/lib/actions/auth";
import { PLANS } from "@/lib/plans";
import { isStripeConfigured, stripe, syncSubscription } from "@/lib/stripe";
import { billingPortalAction, subscribeAction } from "@/lib/actions/billing";
import { PlanPicker } from "@/components/PlanPicker";
import { cleanPromoCode } from "@/lib/promo";
import { ThemePicker } from "@/components/ThemePicker";
import type { Business } from "@/lib/types";
import { SUPPORT_INSTAGRAM } from "@/lib/support";
import { isAdminEmail } from "@/lib/admin-stats";
import { plansOpen, plansOpenLabel } from "@/lib/launch";

export const metadata: Metadata = { title: "Settings" };

type Search = { err?: string; billing?: string; session_id?: string; code?: string };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business, isOwner, user } = await requireBusiness();
  const { err, billing, session_id, code } = await searchParams;
  let b = business;
  // Coming back from Stripe Checkout: record the new plan right away (the webhook also does this).
  if (isStripeConfigured && isOwner && billing === "success" && session_id) {
    try {
      const session = await stripe().checkout.sessions.retrieve(session_id);
      if (session.metadata?.business_id === b.id && session.subscription) {
        const sub = await stripe().subscriptions.retrieve(String(session.subscription));
        await syncSubscription(sub);
        const { data } = await supabase.from("businesses").select("*").eq("id", b.id).single();
        if (data) b = data as Business;
      }
    } catch (e) {
      console.error("plan status refresh failed", e);
    }
  }
  const subscribed = ["active", "trialing", "past_due"].includes(b.subscription_status);
  const open = plansOpen();
  const admin = isAdminEmail(user.email, process.env.ADMIN_EMAILS);
  const planName = PLANS.find((p) => p.id === b.plan)?.name ?? b.plan;

  return (
    <div className="pad">
      <BackLink href="/app/setup" label="Setup" smart />
      <h1>Settings</h1>
      {err && <p className="err" role="alert">{err}</p>}
      {billing === "success" && subscribed && <p className="good" role="status">You&rsquo;re subscribed. Thanks for backing SideKick.</p>}

      {isOwner && (
        <>
          <h3 className="grp" id="plan">Your SideKick plan</h3>
          {subscribed ? (
            <form action={billingPortalAction} className="menu">
              <button>
                <span className="t">
                  <b>{planName}, billed {b.billing_period === "yearly" ? "yearly" : "monthly"}{b.plan === "shop" ? ` · ${b.chairs} chairs` : ""}</b>
                  <span>{b.subscription_status === "past_due" ? "Payment overdue. Tap to update your card." : "Change plan, update card or cancel"}</span>
                </span>
                <span className="chev" aria-hidden="true">›</span>
              </button>
            </form>
          ) : (
            <div className="card">
              <PlanPicker
                action={subscribeAction}
                code={cleanPromoCode(code)}
                closedLabel={open || admin ? null : plansOpenLabel()}
                adminEarly={!open && admin}
              />
            </div>
          )}
          <p className="mut sm" style={{ margin: "8px 4px 0" }}>We never take a percentage of your bookings.</p>
        </>
      )}

      <h3 className="grp">Appearance</h3>
      <div className="card">
        <ThemePicker />
        <p className="sm mut" style={{ margin: "8px 0 0" }}>Your booking page follows each client&rsquo;s own phone setting.</p>
      </div>

      <h3 className="grp">Account</h3>
      <div className="menu">
        <Link href="/app/help">
          <span className="t"><b>Help &amp; support</b><span>Questions, send us a message, or DM @{SUPPORT_INSTAGRAM}</span></span>
          <span className="chev" aria-hidden="true">›</span>
        </Link>
        <Link href="/terms"><span className="t"><b>Terms</b></span><span className="chev" aria-hidden="true">›</span></Link>
        <Link href="/privacy"><span className="t"><b>Privacy</b></span><span className="chev" aria-hidden="true">›</span></Link>
        <form action={signOut}>
          <button><span className="t"><b className="warnT">Sign out</b></span></button>
        </form>
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
