import { DEMO_PAGES, demoPhotoSrc, type DemoPage } from "@/lib/demo-pages";

/* Homepage "center stage": sample phones and notification cards across the full width. Every business, price and
   booking shown here is sample data; photos are licensed Unsplash stock photos (credits at /demo/credits). */

const money = (c: number) => `$${Math.round(c / 100)}`;
const page = (slug: string) => DEMO_PAGES.find((d) => d.slug === slug) as DemoPage;

/* eslint-disable @next/next/no-img-element -- licensed stock photos served by Unsplash */

/** A small phone showing one of the sample pages. */
export function MiniPhone({ slug, cls }: { slug: string; cls: string }) {
  const d = page(slug);
  return (
    <div className={`lpC-mini ${cls}`} aria-hidden="true">
      <div className="lpC-scr">
        <img src={demoPhotoSrc(d.cover.id, 500)} alt="" />
        <div className="lpC-body">
          <div className="lpC-av">{d.business.split(" ").map((w) => w[0]).join("").slice(0, 2)}</div>
          <b>{d.business}</b>
          <span>{d.tagline.split(" · ")[0]}</span>
          {d.services.slice(0, 3).map((s) => (
            <div className="lpC-svc" key={s.name}><span><b>{s.name}</b><i>{s.min} min</i></span><em>{money(s.price)}</em></div>
          ))}
        </div>
        <div className="lpC-cta">Book now</div>
      </div>
    </div>
  );
}

/** Sample notifications spread across the full width of the stage. */
export function StageCards() {
  return (
    <>
      <div className="lp-float lpC-c1" aria-hidden="true"><span className="lp-k">New booking</span><b>Signature cut · Sat 11:00</b><span className="pill a">$15 deposit paid</span></div>
      <div className="lp-float lpC-c2" aria-hidden="true"><span className="lp-k">Your cut to us</span><b className="lp-num">0%</b></div>
      <div className="lp-float lpC-c3" aria-hidden="true"><span className="lp-k">No-show fee</span><b>Charged to card on file</b><span className="pill a">+$40.00</span></div>
      <div className="lp-float lpC-c4" aria-hidden="true"><span className="lp-k">Client notes</span><b>Likes a low taper, #2 on top</b></div>
      <div className="lp-float lpC-c5" aria-hidden="true"><span className="lp-k">Deposits go to</span><b>Your own Stripe account</b></div>
      <div className="lp-float lpC-c6" aria-hidden="true"><span className="lp-k">Calendar</span><b>Cleanup buffer · 15 min</b></div>
    </>
  );
}
