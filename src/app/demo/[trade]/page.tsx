import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProPage } from "@/components/ProPage";
import { DemoTrades } from "@/components/DemoTrades";
import { DEMO_PAGES, demoBusiness, demoDepositCents, demoPage, demoPhotoSrc } from "@/lib/demo-pages";
import { pageStyle, pageWrap } from "@/lib/page-style";
import { addonsFor } from "@/lib/extras";
import { money } from "@/lib/money";
import { addDays, fmtDuration, fmtTime, isDay, zonedParts } from "@/lib/time";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;

type Params = { trade: string };
type Search = { service?: string; day?: string; time?: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const d = demoPage((await params).trade);
  if (!d) return { title: "Not found" };
  return {
    title: `Sample booking page for ${d.label.toLowerCase()} · SideKick`,
    description: `See what a SideKick booking page looks like for ${d.label.toLowerCase()}. Sample page with a made-up business.`,
    robots: { index: false },
  };
}

export default async function DemoPage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }) {
  const d = demoPage((await params).trade);
  if (!d) notFound();
  const sp = await searchParams;
  const pb = demoBusiness(d);
  const st = pageStyle(pb.staff);
  const base = `/demo/${d.slug}`;

  // Sample openings on the next open day (made up, not a real calendar).
  const now = zonedParts(new Date(), pb.business.timezone);
  let soon: { day: string; times: number[] } | null = null;
  for (let i = 0; i < 7 && !soon; i++) {
    const day = addDays(now.day, i);
    const h = pb.hours[(now.weekday + i) % 7];
    const times = h ? d.times.filter((t) => t >= h.open && t < h.close && (i > 0 || t > now.minutes + 30)) : [];
    if (times.length) soon = { day, times };
  }

  const tapped = pb.services.find((s) => s.id === sp.service);
  const time = Number(sp.time);
  const dep = tapped ? demoDepositCents(d, tapped) : 0;
  const extras = tapped ? addonsFor(pb.addons, tapped.id) : [];

  return (
    <div className={`smp pt-light${st.layout === "website" ? " site" : ""}`}>
      <header className="dm-top">
        <Link href="/#samples" className="dm-back" aria-label="Back to SideKick">‹ SideKick</Link>
        <span className="dm-flag">Sample page</span>
        <Link href="/signup" className="dm-get">Get yours</Link>
      </header>
      <DemoTrades trades={DEMO_PAGES.map(({ slug, label }) => ({ slug, label }))} current={d.slug} />
      <p className="dm-note">
        This is what a {d.one}&rsquo;s SideKick page could look like. <b>{d.business}</b> is a made-up business, and prices are examples only.
      </p>
      <div {...pageWrap(st)}>
        <ProPage
          pb={pb}
          st={st}
          base={base}
          trail=""
          policyFrom={pb.business}
          payNote={(s) => {
            const c = demoDepositCents(d, s);
            return c ? ` · ${money(c)} deposit` : s.pay_option === "shop" ? " · Pay at the shop" : "";
          }}
          soon={soon}
          today={now.day}
          photoSrc={(id) => demoPhotoSrc(id)}
          sample
        />
        <p className="dm-credit">
          Sample page. Photos are free stock photos from Unsplash, not this business&rsquo;s work. <Link href="/demo/credits">Photo credits</Link>
        </p>
      </div>

      {tapped && (
        <div className="dm-scrim" role="dialog" aria-modal="true" aria-labelledby="dm-h">
          <div className="dm-sheet">
            <span className="dm-k">Sample page</span>
            <h2 id="dm-h">{tapped.name}</h2>
            <p className="dm-m">
              {fmtDuration(tapped.duration_min)} · {money(tapped.price_cents)}
              {isDay(sp.day) && Number.isInteger(time) ? ` · ${fmtTime(time)}` : ""}
            </p>
            {extras.length > 0 && (
              <div className="dm-adds">
                <b>Extras they can add</b>
                {extras.map((a) => (
                  <span key={a.id}>
                    {a.name}
                    <em>{a.price_cents ? `+${money(a.price_cents)}` : "Free"}{a.extra_min ? ` · +${fmtDuration(a.extra_min)}` : ""}</em>
                  </span>
                ))}
              </div>
            )}
            <ol className="dm-steps">
              <li>Your client picks a time from your real calendar{extras.length ? " and ticks any extras" : ""}.</li>
              <li>{dep ? `They pay the ${money(dep)} deposit to your own Stripe account.` : "Nothing to pay up front. They pay you at the appointment."}</li>
              <li>You both get a confirmation. No calls, no back-and-forth.</li>
            </ol>
            <p className="dm-fine">Booking is turned off on sample pages.</p>
            <Link href="/signup" className="btn block">Get my booking page</Link>
            <Link href={`${base}#services`} className="dm-close" scroll={false}>Keep looking</Link>
          </div>
        </div>
      )}
    </div>
  );
}
