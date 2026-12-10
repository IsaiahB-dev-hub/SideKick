import Link from "next/link";
import { DEMO_PAGES, demoPhotoSrc, type DemoPage } from "@/lib/demo-pages";

/* Preview pieces for the "fill the empty sides" homepage options. Every business, price and
   booking shown here is sample data; photos are licensed Unsplash stock photos (credits at /demo/credits). */

const money = (c: number) => `$${Math.round(c / 100)}`;
const page = (slug: string) => DEMO_PAGES.find((d) => d.slug === slug) as DemoPage;

/* eslint-disable @next/next/no-img-element -- licensed stock photos served by Unsplash */

/** Option A: sample pages roll past edge to edge. */
export function FilmStrip() {
  const n = DEMO_PAGES.length;
  return (
    <div className="lpA-strip">
      <div className="lpA-track">
        {[...DEMO_PAGES, ...DEMO_PAGES].map((d, i) => (
          <Link key={i} href={`/demo/${d.slug}`} className="lp-tc" aria-hidden={i >= n || undefined} tabIndex={i >= n ? -1 : undefined}>
            <img src={demoPhotoSrc(d.photos[0].id, 480)} alt="" loading="lazy" />
            <span><b>{d.label}</b><i>See sample page →</i></span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Option A: thin editorial rails in the side margins on wide screens. */
export function SideRails() {
  return (
    <div className="lpA-rails" aria-hidden="true">
      <span className="l">Booking for appointment-based businesses <i /> Deposits <i /> Calendar <i /> Clients</span>
      <span className="r">Booked &amp; paid <i /> No commission <i /> Your own Stripe <i /> sidekickbooking.com</span>
    </div>
  );
}

/** Option B: a photo mosaic that bleeds off the right edge, behind the hero phone. */
export function HeroMosaic() {
  const tiles = [
    page("barber").photos[0], page("nails").photos[0], page("braider").photos[0],
    page("lash-brow").photos[2], page("tattoo").photos[1], page("esthetician").photos[0],
  ];
  return (
    <div className="lpB-mosaic" aria-hidden="true">
      {tiles.map((p, i) => <img key={p.id} className={`t${i}`} src={demoPhotoSrc(p.id, 700)} alt="" />)}
    </div>
  );
}

/** Option C: a small phone showing one of the sample pages. */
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

/** Option C: sample notifications spread across the full width of the stage. */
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
