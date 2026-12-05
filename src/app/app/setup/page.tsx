import { LegalLinks } from "@/components/LegalLinks";
import Link from "next/link";
import type { Metadata } from "next";
import { loadTeam, myLinkPath, requireBusiness } from "@/lib/data";
import { loadServicesAndHours } from "@/lib/pro-data";
import { signOut } from "@/lib/actions/auth";
import { siteUrl } from "@/lib/env";
import { money } from "@/lib/money";
import { DAY_SHORT, fmtDuration, fmtShortTime } from "@/lib/time";
import { policyText } from "@/lib/types";
import { PLANS } from "@/lib/plans";
import { isStripeConfigured, refreshPaymentsStatus, refreshStaffPaymentsStatus, stripe, syncSubscription } from "@/lib/stripe";
import { SubmitButton } from "@/components/SubmitButton";
import { billingPortalAction, connectStripeAction, subscribeAction } from "@/lib/actions/billing";
import { PlanPicker } from "@/components/PlanPicker";
import type { Business } from "@/lib/types";
import { ThemePicker } from "@/components/ThemePicker";

export const metadata: Metadata = { title: "Setup" };

function Section({ title, edit, children }: { title: string; edit?: string; children: React.ReactNode }) {
  return (
    <div className="card mt16">
      <div className="row"><b>{title}</b><span className="sp" />{edit && <Link className="btn ghost sm" href={`/app/setup/${edit}`}>Edit</Link>}</div>
      <div className="mt8">{children}</div>
    </div>
  );
}

type Search = { joined?: string; saved?: string; err?: string; payerr?: string; stripe?: string; billing?: string; session_id?: string };

export default async function SetupPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business, me: meNow, isOwner } = await requireBusiness();
  let me = meNow;
  const { joined, saved, err, payerr, stripe: stripeReturn, billing, session_id } = await searchParams;
  let b = business;
  // Keep payment and plan status fresh (webhooks also do this; this covers the moment you return from Stripe).
  if (isStripeConfigured) {
    try {
      if (isOwner && b.stripe_account_id && (b.stripe_payments_status !== "active" || stripeReturn)) {
        b = { ...b, stripe_payments_status: await refreshPaymentsStatus(b) };
      }
      if (!isOwner && me.stripe_account_id && (me.stripe_payments_status !== "active" || stripeReturn)) {
        me = { ...me, stripe_payments_status: await refreshStaffPaymentsStatus(me) };
      }
      if (isOwner && billing === "success" && session_id) {
        const session = await stripe().checkout.sessions.retrieve(session_id);
        if (session.metadata?.business_id === b.id && session.subscription) {
          const sub = await stripe().subscriptions.retrieve(String(session.subscription));
          await syncSubscription(sub);
          const { data } = await supabase.from("businesses").select("*").eq("id", b.id).single();
          if (data) b = data as Business;
        }
      }
    } catch (e) {
      console.error("stripe status refresh failed", e);
    }
  }
  const subscribed = ["active", "trialing", "past_due"].includes(b.subscription_status);
  const { services, hours } = await loadServicesAndHours(supabase, me.id);
  const byDay = new Map(hours.map((h) => [h.weekday, h]));
  const link = `${siteUrl()}${myLinkPath(b, me)}`;
  const team = isOwner ? await loadTeam(supabase, b.id) : [];
  // Whose Stripe account this person connects: the shop's (owner) or their own (barber).
  const payer = isOwner ? b : me;
  const barberUsesShop = !isOwner && b.payments_mode === "shop";
  return (
    <div className="pad">
      <h1>Setup</h1>
      {saved && <p className="good" role="status">Saved.</p>}
      {joined && <p className="good" role="status">You&rsquo;re on the team at {b.business_name}. Check your services and hours below, add your photos, then share your booking link.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      {billing === "success" && subscribed && <p className="good" role="status">You&rsquo;re subscribed. Thanks for backing SideKick.</p>}
      <Section title="Your booking link">
        <p className="sm" style={{ margin: 0 }}><b>{link.replace(/^https?:\/\//, "")}</b></p>
        <Link className="btn sm mt8" href="/app/share">Share link and QR code</Link>
      </Section>
      <Section title="Photos">
        <p className="sm mut" style={{ margin: 0 }}>Add a profile photo and pictures of your work. They show on your booking page, and clients can tap &ldquo;Book this look&rdquo;.</p>
        <Link className="btn sm mt8" href="/app/photos">Manage photos</Link>
      </Section>
      <Section title="Appearance">
        <ThemePicker />
        <p className="sm mut mt8" style={{ margin: "8px 0 0" }}>Your booking page follows each client&rsquo;s own phone setting.</p>
      </Section>
      {isOwner ? (
        <Section title="Your shop" edit="shop">
          <div className="sm">{b.business_name} · {b.pro_name}</div>
          <div className="sm mut">{[b.city, b.phone, b.timezone.replace(/_/g, " ")].filter(Boolean).join(" · ")}</div>
        </Section>
      ) : (
        <Section title="You">
          <div className="sm">{me.name} at {b.business_name}</div>
          <div className="sm mut">Ask your shop owner to change your name or the shop&rsquo;s details.</div>
        </Section>
      )}
      {isOwner && (
        <Section title="Your team">
          <p className="sm" style={{ margin: 0 }}>
            {team.length > 1 ? `${team.length} people on your team. ` : "Just you for now. "}
            Invite your team so each person gets their own login, calendar and booking link.
          </p>
          <Link className="btn sm mt8" href="/app/team">{team.length > 1 ? "Manage team" : "Add your team"}</Link>
        </Section>
      )}
      <Section title="Services" edit="services">
        <div className="list">
          {services.map((s) => (
            <div key={s.id}><span className="sp">{s.name}<br /><span className="mut sm">{fmtDuration(s.duration_min)} · rebook every {s.rebook_weeks} wk</span></span><b>{money(s.price_cents)}</b></div>
          ))}
        </div>
      </Section>
      <Section title="Hours" edit="hours">
        <div className="sm">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const h = byDay.get(d);
            return <div key={d} className="row"><span style={{ width: 44 }}>{DAY_SHORT[d]}</span><span className={h ? "" : "mut"}>{h ? `${fmtShortTime(h.open_min)} – ${fmtShortTime(h.close_min)}` : "Closed"}</span></div>;
          })}
          <div className="mut mt8">{b.buffer_minutes ? `${b.buffer_minutes} minute buffer between clients` : "No buffer between clients"}</div>
        </div>
      </Section>
      <Section title="Deposits and no-shows" edit={isOwner ? "deposits" : undefined}>
        <div className="sm">{policyText(b)}</div>
        {!isOwner && <div className="sm mut mt8">Your shop owner sets this for the whole shop.</div>}
      </Section>
      <Section title="Get paid (deposits and no-show fees)">
        <span id="pay" />
        {payerr && <p className="err" role="alert">{payerr}</p>}
        {barberUsesShop ? (
          <p className="sm mut" style={{ margin: 0 }}>Your shop collects deposits and no-show fees on its own Stripe account. Nothing to set up here.</p>
        ) : !isStripeConfigured ? (
          <p className="sm mut" style={{ margin: 0 }}>Card payments switch on once SideKick&rsquo;s Stripe keys are added.</p>
        ) : payer.stripe_payments_status === "active" ? (
          <>
            <p className="good" style={{ margin: 0 }}>Stripe is connected. Deposits and no-show fees go straight to your Stripe account. SideKick takes nothing.</p>
            <a className="btn ghost sm mt8" href="https://dashboard.stripe.com" target="_blank" rel="noreferrer">Open Stripe</a>
          </>
        ) : (
          <>
            <p className="sm" style={{ margin: 0 }}>
              {payer.stripe_account_id
                ? payer.stripe_payments_status === "restricted"
                  ? "Stripe needs a few more details before you can take payments."
                  : "Almost there. Finish your Stripe setup to start taking deposits."
                : "Connect Stripe to take deposits and charge no-show fees. Money goes straight to your bank. SideKick never takes a cut."}
            </p>
            <form action={connectStripeAction}><SubmitButton pending="Opening Stripe…">{payer.stripe_account_id ? "Finish Stripe setup" : "Connect Stripe"}</SubmitButton></form>
          </>
        )}
      </Section>
      {isOwner && <Section title="Your SideKick plan">
        <span id="plan" />
        {subscribed ? (
          <>
            <div className="sm">
              <b>{PLANS.find((p) => p.id === b.plan)?.name ?? b.plan}</b>, billed {b.billing_period === "yearly" ? "yearly" : "monthly"}
              {b.plan === "shop" ? ` · ${b.chairs} chairs` : ""}
              {b.subscription_status === "past_due" ? " · payment overdue" : ""}
            </div>
            <form action={billingPortalAction}><button className="btn ghost sm mt8">Manage plan and billing</button></form>
          </>
        ) : (
          <PlanPicker action={subscribeAction} />
        )}
        <div className="mut sm mt8">We never take a percentage of your bookings.</div>
      </Section>}
      <form action={signOut} className="mt24"><button className="btn ghost block">Sign out</button></form>
      <LegalLinks className="foot mut sm" />
      <div style={{ height: 24 }} />
    </div>
  );
}
