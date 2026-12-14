/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import type { Metadata } from "next";
import { loadTeam, myLinkPath, requireBusiness } from "@/lib/data";
import { loadServicesAndHours } from "@/lib/pro-data";
import { siteUrl } from "@/lib/env";
import { isStripeConfigured, refreshPaymentsStatus, refreshStaffPaymentsStatus } from "@/lib/stripe";
import { SubmitButton } from "@/components/SubmitButton";
import { connectStripeAction } from "@/lib/actions/billing";
import { photoUrl } from "@/lib/photos";
import { initials } from "@/lib/text";
import { showSetupOffer } from "@/lib/setup-orders";
import { depositSummary, hoursSummary, servicesSummary } from "@/lib/setup-summary";
import { currentPreset, pageChecklist, pageStyle } from "@/lib/page-style";

export const metadata: Metadata = { title: "Setup" };

/** One tappable line in a Setup list: title, a short summary, and an arrow. */
function Row({ href, title, sub, pill, external }: { href?: string; title: string; sub: React.ReactNode; pill?: React.ReactNode; external?: boolean }) {
  const inner = (
    <>
      <span className="t"><b>{title}</b><span>{sub}</span></span>
      {pill}
      {href && <span className="chev" aria-hidden="true">›</span>}
    </>
  );
  if (!href) return <div>{inner}</div>;
  if (external) return <a href={href} target="_blank" rel="noreferrer">{inner}</a>;
  return <Link href={href}>{inner}</Link>;
}

type Search = { joined?: string; saved?: string; err?: string; payerr?: string; stripe?: string };

export default async function SetupPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business, me: meNow, isOwner } = await requireBusiness();
  let me = meNow;
  let b = business;
  const { joined, saved, err, payerr, stripe: stripeReturn } = await searchParams;
  // Keep payment status fresh (webhooks also do this; this covers the moment you return from Stripe).
  if (isStripeConfigured) {
    try {
      if (isOwner && b.stripe_account_id && (b.stripe_payments_status !== "active" || stripeReturn)) {
        b = { ...b, stripe_payments_status: await refreshPaymentsStatus(b) };
      }
      if (!isOwner && me.stripe_account_id && (me.stripe_payments_status !== "active" || stripeReturn)) {
        me = { ...me, stripe_payments_status: await refreshStaffPaymentsStatus(me) };
      }
    } catch (e) {
      console.error("stripe status refresh failed", e);
    }
  }
  const head = { count: "exact" as const, head: true };
  const [{ services, hours }, team, { count: photoCount }, setupOffer, { count: addonCount }, { count: productCount }, { count: reviewCount }] = await Promise.all([
    loadServicesAndHours(supabase, me.id),
    isOwner ? loadTeam(supabase, b.id) : Promise.resolve([]),
    supabase.from("photos").select("id", head).eq("staff_id", me.id),
    showSetupOffer(b, isOwner),
    supabase.from("addons").select("id", head).eq("staff_id", me.id),
    supabase.from("products").select("id", head).eq("staff_id", me.id),
    supabase.from("reviews").select("id", head).eq("staff_id", me.id).is("hidden_at", null),
  ]);
  const st = pageStyle(me);
  const todo = pageChecklist(st, photoCount ?? 0, services);
  const done = todo.filter((t) => t.done).length;
  const style = currentPreset(st);
  const n = (c: number | null, one: string, none: string) => (c ? `${c} ${one}${c === 1 ? "" : "s"}` : none);
  const link = `${siteUrl()}${myLinkPath(b, me)}`;
  const avatar = me.avatar_path ?? (isOwner ? b.avatar_path : null);
  const photos = photoCount ?? 0;
  // Whose Stripe account this person connects: the shop's (owner) or their own (team member).
  const payer = isOwner ? b : me;
  const usesShopStripe = !isOwner && b.payments_mode === "shop";

  let stripeRow: React.ReactNode;
  if (usesShopStripe) {
    stripeRow = <Row title="Stripe" sub="Your shop collects deposits on its own Stripe. Nothing to set up." />;
  } else if (!isStripeConfigured) {
    stripeRow = <Row title="Stripe" sub="Card payments switch on once SideKick’s Stripe keys are added." />;
  } else if (payer.stripe_payments_status === "active") {
    stripeRow = <Row href="https://dashboard.stripe.com" external title="Stripe" sub="Money goes straight to your bank" pill={<span className="pill a">Connected</span>} />;
  } else {
    stripeRow = (
      <div>
        <span className="t">
          <b>Stripe</b>
          <span>
            {payer.stripe_account_id
              ? payer.stripe_payments_status === "restricted" ? "Stripe needs a few more details." : "Almost there. Finish setting up."
              : "Connect to take deposits and no-show fees. SideKick never takes a cut."}
          </span>
        </span>
        <form action={connectStripeAction}>
          <SubmitButton pending="Opening…" className="btn sm">{payer.stripe_account_id ? "Finish" : "Connect"}</SubmitButton>
        </form>
      </div>
    );
  }

  return (
    <div className="pad">
      <h1>Setup</h1>
      {saved && <p className="good" role="status">Saved.</p>}
      {joined && <p className="good" role="status">You&rsquo;re on the team at {b.business_name}. Check your services and hours, add your photos, then share your booking link.</p>}
      {err && <p className="err" role="alert">{err}</p>}

      <div className="card mt16">
        <div className="prof">
          {avatar ? <img className="avatar-img" src={photoUrl(avatar)} alt="" width={56} height={56} /> : <div className="av">{initials(isOwner ? b.business_name : me.name)}</div>}
          <div className="sp">
            <b>{isOwner ? b.business_name : `${me.name} at ${b.business_name}`}</b>
            <div className="sm mut link">{link.replace(/^https?:\/\//, "")}</div>
          </div>
        </div>
        <div className={isOwner ? "g2 mt16" : "mt16"}>
          <Link className="btn sm block center" href="/app/share">Share link and QR</Link>
          {isOwner && <Link className="btn ghost sm block center" href="/app/setup/shop">Edit details</Link>}
        </div>
        {!isOwner && <p className="sm mut" style={{ margin: "8px 0 0" }}>Ask your shop owner to change your name or the shop&rsquo;s details.</p>}
      </div>

      <h3 className="grp">Your business</h3>
      <div className="menu">
        <Row href="/app/setup/services" title="Services" sub={servicesSummary(services)} />
        <Row href="/app/setup/hours" title="Hours" sub={`${hoursSummary(hours)}${b.buffer_minutes ? ` · ${b.buffer_minutes} min between clients` : ""}`} />
        {isOwner && <Row href="/app/team" title="Team" sub={team.length > 1 ? `${team.length} people` : "Just you. Tap to invite your team."} />}
      </div>

      <h3 className="grp">Your booking page</h3>
      <div className="menu">
        <Row
          href="/app/setup/look"
          title="Look and about you"
          sub={`${style ? `${style.label} style` : "Custom style"} · ${done === todo.length ? "All set" : `${done} of ${todo.length} done`}`}
          pill={done < todo.length ? <span className="pill d">Finish</span> : undefined}
        />
        <Row href="/app/photos" title="Photos" sub={`${avatar ? "Profile photo" : "No profile photo"} and ${photos} picture${photos === 1 ? "" : "s"} of your work`} />
        <Row href="/app/setup/addons" title="Add-ons" sub={n(addonCount, "add-on", "Extras clients can tick when they book")} />
        <Row href="/app/setup/products" title="Products" sub={n(productCount, "product", "Show what you sell")} />
        <Row href="/app/reviews" title="Reviews" sub={n(reviewCount, "review", "From clients who came in")} />
      </div>
      {setupOffer && (
        <p className="sm mut setup-nudge">
          <Link href="/app/settings#setup">Want us to set this up for you?</Link> One-time, optional.
        </p>
      )}

      <h3 className="grp" id="pay">Getting paid</h3>
      {payerr && <p className="err" role="alert">{payerr}</p>}
      <div className="menu">
        <Row href={isOwner ? "/app/setup/deposits" : undefined} title="Deposits and no-shows" sub={isOwner ? depositSummary(b) : `${depositSummary(b)} · set by your shop owner`} />
        {stripeRow}
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
