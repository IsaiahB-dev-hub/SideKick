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
import { isAdminUser } from "@/lib/admin-stats";
import { plansOpen, plansOpenLabel } from "@/lib/launch";
import { buySetupAction } from "@/lib/actions/billing";
import { recordSetupOrder, setupOrderFor } from "@/lib/setup-orders";
import { SETUP_SERVICE, SETUP_STATUS_LABEL, SETUP_TIMING, setupIncluded } from "@/lib/setup-service";
import { SetupIncludes } from "@/components/SetupIncludes";
import { SetupIntake } from "@/components/SetupIntake";
import { SubmitButton } from "@/components/SubmitButton";
import { isNativeApp } from "@/lib/native-server";
import { NATIVE_NO_PURCHASE } from "@/lib/native";

export const metadata: Metadata = { title: "Settings" };

type Search = { err?: string; billing?: string; setup?: string; session_id?: string; code?: string };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business, isOwner, user } = await requireBusiness();
  const { err, billing, setup, session_id, code } = await searchParams;
  let b = business;
  // Coming back from Stripe Checkout: record the new plan right away (the webhook also does this).
  if (isStripeConfigured && isOwner && billing === "success" && session_id) {
    try {
      const session = await stripe().checkout.sessions.retrieve(session_id);
      if (session.metadata?.business_id === b.id) await recordSetupOrder(session);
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
  // Coming back from buying setup on its own.
  if (isStripeConfigured && isOwner && setup === "success" && session_id) {
    try {
      const session = await stripe().checkout.sessions.retrieve(session_id);
      if (session.metadata?.business_id === b.id) await recordSetupOrder(session);
    } catch (e) {
      console.error("setup status refresh failed", e);
    }
  }
  const order = isOwner ? await setupOrderFor(b.id) : null;
  const subscribed = ["active", "trialing", "past_due"].includes(b.subscription_status);
  const open = plansOpen();
  const admin = isAdminUser(user);
  const planName = PLANS.find((p) => p.id === b.plan)?.name ?? b.plan;
  // Inside the iPhone app nothing is for sale (Apple rule): plan info is read-only and the setup offer is hidden.
  const inApp = await isNativeApp();

  return (
    <div className="pad">
      <BackLink href="/app/setup" label="Setup" smart />
      <h1>Settings</h1>
      {err && <p className="err" role="alert">{err}</p>}
      {billing === "success" && subscribed && <p className="good" role="status">You&rsquo;re subscribed. Thanks for backing SideKick.</p>}

      {isOwner && (
        <>
          <h3 className="grp" id="plan">Your SideKick plan</h3>
          {inApp ? (
            <div className="card">
              {subscribed ? (
                <b>{planName}, billed {b.billing_period === "yearly" ? "yearly" : "monthly"}{b.plan === "shop" ? ` · ${b.chairs} chairs` : ""}</b>
              ) : (
                <b>No plan yet</b>
              )}
              <p className="sm mut" style={{ margin: "6px 0 0" }}>{NATIVE_NO_PURCHASE}</p>
            </div>
          ) : subscribed ? (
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
                offerSetup={!order}
              />
            </div>
          )}
          <p className="mut sm" style={{ margin: "8px 4px 0" }}>We never take a percentage of your bookings.</p>

          {(!inApp || order) && <h3 className="grp" id="setup">Done-for-you setup</h3>}
          {(!inApp || order) && <div className="card">
            {order ? (
              <>
                <div className="row">
                  <b>{order.status === "done" ? "Your setup is done" : "Your setup is booked"}</b>
                  <span className="sp" />
                  <span className={`pill${order.status === "done" ? " a" : ""}`}>{SETUP_STATUS_LABEL[order.status]}</span>
                </div>
                {order.status === "done" ? (
                  <p className="sm mut" style={{ margin: "6px 0 0" }}>Thanks for letting us set you up. Questions? <Link href="/app/help">Help &amp; support</Link> or DM @{SUPPORT_INSTAGRAM}.</p>
                ) : (
                  <>
                    <p className="sm" style={{ margin: "6px 0 0" }}>
                      {order.intake_at ? "We have your info. We’ll reach out to book your walkthrough call." : "Tell us what to load in. Photos and your logo can go to us by Instagram DM."}{" "}
                      {SETUP_TIMING}
                    </p>
                    <details className="setup-more" open={!order.intake_at}>
                      <summary>{order.intake_at ? "Change my answers" : "Your setup info"}</summary>
                      <SetupIntake intake={order.intake ?? {}} sentBefore={!!order.intake_at} />
                    </details>
                  </>
                )}
              </>
            ) : subscribed && setupIncluded(b.plan) ? (
              <p className="sm" style={{ margin: 0 }}>Setup is included with SideKick Elite. DM us at @{SUPPORT_INSTAGRAM} and we&rsquo;ll get started.</p>
            ) : (
              <form action={buySetupAction}>
                <p className="sm" style={{ margin: 0 }}><b>Want us to set it up for you?</b> {SETUP_SERVICE.why}</p>
                <SetupIncludes />
                <SubmitButton pending="Opening checkout…" className="btn ghost sm mt8">Get setup · ${SETUP_SERVICE.price} one-time</SubmitButton>
                {!subscribed && !open && <p className="sm mut" style={{ margin: "6px 0 0" }}>You can get set up now, before plans open, so you&rsquo;re ready on day one. Your booking page goes live once your plan starts.</p>}
              </form>
            )}
          </div>}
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
        <Link href="/app/settings/delete"><span className="t"><b>Delete my account</b><span>Removes your login and, for shop owners, the whole shop</span></span><span className="chev" aria-hidden="true">›</span></Link>
        <form action={signOut}>
          <button><span className="t"><b className="warnT">Sign out</b></span></button>
        </form>
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
