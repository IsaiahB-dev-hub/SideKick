import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Pricing } from "@/components/Pricing";
import { CraftScene } from "@/components/CraftScene";
import { LegalLinks } from "@/components/LegalLinks";
import { businessLine } from "@/lib/legal";
import { plansOpenAt, plansOpenLabel } from "@/lib/launch";
import { LIGHT_VIEWPORT } from "@/lib/theme";
import { DEMO_PAGES, demoPhotoSrc } from "@/lib/demo-pages";
import { FilmStrip, SideRails, HeroMosaic, MiniPhone, StageCards } from "@/components/HomeLooks";

export const viewport = LIGHT_VIEWPORT;


const FEATURES = [
  {
    t: "A booking page that fits your brand",
    d: "Your photos, services and policies on one link. Put it in your bio, print the QR code, done.",
    art: [["sidekickbooking.com/yourname", "Your link"], ["Photos, services and policies", "Yours"]],
  },
  {
    t: "Deposits that cut down no-shows",
    d: "Take a deposit at booking or charge a no-show in one tap. The money goes to your own Stripe account, never through SideKick.",
    art: [["Deposit at booking", "+$15.00"], ["No-show fee", "+$40.00"], ["Pay at the shop", "Your choice"]],
  },
  {
    t: "A calendar that can't double-book",
    d: "Day and week views, cleanup buffers, blocked time, and every client's visits and notes right where you need them.",
    art: [["10:00 · Fade + beard", "45m"], ["10:45 · Cleanup buffer", "15m"], ["11:00 · Color touch-up", "1h 30m"]],
  },
];

/** The phone in the hero: a static picture of a booking page, filled with sample data. */
function HeroPhone() {
  return (
    <div className="lp-phone" aria-hidden="true">
      <div className="lp-scr">
        <div className="lp-cover" />
        <div className="lp-bk">
          <div className="lp-av">NS</div>
          <b className="lp-name">Northside Studio</b>
          <span className="lp-sub">Cuts · Color · Grooming</span>
          <div className="lp-tabs"><span className="on">Services</span><span>Photos</span><span>Policies</span></div>
          <div className="lp-svc sel"><span><b>Signature cut</b><i>60 min · $15 deposit</i></span><em>$45</em><u>✓</u></div>
          <div className="lp-svc"><span><b>Beard trim</b><i>20 min</i></span><em>$20</em><u>+</u></div>
          <div className="lp-days"><span>Thu<b>11</b></span><span>Fri<b>12</b></span><span className="on">Sat<b>13</b></span><span>Sun<b>14</b></span></div>
          <div className="lp-times"><span>9:00</span><span className="on">11:00</span><span>1:30</span></div>
        </div>
        <div className="lp-cta"><span>Book Sat 11:00</span><span>$15 deposit</span></div>
      </div>
    </div>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ look?: string }> }) {
  const raw = (await searchParams).look;
  const look = raw === "a" || raw === "b" || raw === "c" ? raw : "";
  return (
    <div className={`lp${look ? " v-" + look : ""}`}>
      {look === "a" && <><div className="lpA-wash" aria-hidden="true" /><SideRails /></>}
      <div className="lp-wrap">
        <header className="lp-nav">
          <Logo />
          <nav className="lp-links" aria-label="Sections">
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
          </nav>
          <span className="sp" />
          <Link href="/login" className="lp-signin">Sign in</Link>
          <Link href="/signup" className="btn">Get started</Link>
        </header>

{look === "c" ? (
        <section className="lpC-hero">
          <div className="lp-copy">
            <p className="lp-eyebrow">Booking for appointment-based businesses</p>
            <h1>Stay booked. <em>Get paid.</em></h1>
            <p className="lp-lede">
              A booking page that shows off your work, deposits that protect your time, and a calendar that runs itself. One flat monthly price. We never take a percentage from you or your clients.
            </p>
            <div className="lp-ctas">
              <Link href="/signup" className="btn">Get started free</Link>
              <a href="#pricing" className="btn ghost">See pricing</a>
            </div>
            <div className="lp-crafts">
              <span>See a sample page for your craft</span>
              <div>
                {DEMO_PAGES.map((d) => <Link key={d.slug} href={`/demo/${d.slug}`}>{d.label}</Link>)}
              </div>
            </div>
            <ul className="lp-ticks">
              <li>No commission</li>
              <li>No booking fees</li>
              <li>Paid to your own Stripe</li>
            </ul>
            <p className="lp-fine">
              Card deposits and no-show fees run through your own Stripe account, so Stripe&rsquo;s standard card processing fees apply. Those go to Stripe, not us.
            </p>
          </div>
          <div className="lpC-stage">
            <MiniPhone slug="barber" cls="l" />
            <div className="lpC-center"><HeroPhone /></div>
            <MiniPhone slug="nails" cls="r" />
            <StageCards />
            <p className="lpC-samp">Sample pages and notifications. Made-up businesses, example prices, stock photos.</p>
          </div>
        </section>
        ) : (
        <section className="lp-hero">
          <div className="lp-copy">
            <p className="lp-eyebrow">Booking for appointment-based businesses</p>
            <h1>Stay booked. <em>Get paid.</em></h1>
            <p className="lp-lede">
              A booking page that shows off your work, deposits that protect your time, and a calendar that runs itself. One flat monthly price. We never take a percentage from you or your clients.
            </p>
            <div className="lp-ctas">
              <Link href="/signup" className="btn">Get started free</Link>
              <a href="#pricing" className="btn ghost">See pricing</a>
            </div>
            <div className="lp-crafts">
              <span>See a sample page for your craft</span>
              <div>
                {DEMO_PAGES.map((d) => <Link key={d.slug} href={`/demo/${d.slug}`}>{d.label}</Link>)}
              </div>
            </div>
            <ul className="lp-ticks">
              <li>No commission</li>
              <li>No booking fees</li>
              <li>Paid to your own Stripe</li>
            </ul>
            <p className="lp-fine">
              Card deposits and no-show fees run through your own Stripe account, so Stripe&rsquo;s standard card processing fees apply. Those go to Stripe, not us.
            </p>
          </div>
          <div className="lp-visual">
            {look === "b" && <HeroMosaic />}
            <div className="lp-art" aria-hidden="true"><i className="lp-arch" /><i className="lp-orb" /></div>
            <HeroPhone />
            <div className="lp-float lp-f1" aria-hidden="true">
              <span className="lp-k">New booking</span>
              <b>Signature cut · Sat 11:00</b>
              <span className="pill a">$15 deposit paid</span>
            </div>
            <div className="lp-float lp-f2" aria-hidden="true">
              <span className="lp-k">Your cut to us</span>
              <b className="lp-num">0%</b>
            </div>
            <p className="lp-samp">{look === "b" ? "Sample booking page · stock photos" : "Sample booking page"}</p>
          </div>
        </section>
        )}

        <section className="lp-try" id="samples" aria-labelledby="try-h">
          <div className="lp-try-h">
            <h2 id="try-h">See <em>your</em> booking page.</h2>
            <p>Tap your craft to open a sample page, built with the same design your clients would see.</p>
          </div>
          {look === "a" ? <FilmStrip /> : (
          <div className="lp-try-row">
            {DEMO_PAGES.map((d) => (
              <Link key={d.slug} href={`/demo/${d.slug}`} className="lp-tc">
                {/* eslint-disable-next-line @next/next/no-img-element -- licensed stock photo served by Unsplash */}
                <img src={demoPhotoSrc(d.photos[0].id, 480)} alt="" loading="lazy" />
                <span><b>{d.label}</b><i>See sample page →</i></span>
              </Link>
            ))}
          </div>
          )}
          <p className="lp-try-fine">Sample pages use made-up businesses, example prices and stock photos.</p>
        </section>

        <CraftScene />

        <section className="lp-sec" id="features">
          <div className="lp-sh">
            <h2>Run the business. <em>Not</em> the back-and-forth.</h2>
            <p>Clients book themselves, pay a deposit if you ask for one, and get a confirmation. You get your evenings back.</p>
          </div>
          <div className="lp-feat">
            {FEATURES.map((f) => (
              <article className="lp-fc" key={f.t}>
                <div className="lp-fart" aria-hidden="true">
                  {f.art.map(([a, b]) => <div className="lp-mini" key={a}><span>{a}</span><b>{b}</b></div>)}
                </div>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </article>
            ))}
          </div>
          <div className="lp-more">
            <span>Clients and history</span><span>Client import from a spreadsheet</span><span>Works like an app on your phone</span><span>Team calendar for shops</span><span>Instagram DM booking through your own ManyChat</span>
          </div>
        </section>

        <section className="lp-band">
          <div className="lp-zero" aria-hidden="true">0<small>%</small></div>
          <div>
            <h2>Keep every dollar <em>you earn.</em></h2>
            <p>Some booking apps take a percentage of new clients they send you. SideKick never takes a percentage from you or your clients. Just one flat monthly price.</p>
            <Link href="/signup" className="btn">Get started</Link>
          </div>
        </section>

        <section className="lp-sec lp-pricing" id="pricing">
          <div className="lp-sh">
            <h2>One flat price. <em>No surprises.</em></h2>
            <p>Pay monthly, or pay yearly and get two months free.</p>
          </div>
          <Pricing openAt={plansOpenAt()} openLabel={plansOpenLabel()} />
        </section>

        <footer className="lp-foot">
          <span>© {new Date().getFullYear()} {businessLine()}</span>
          <LegalLinks className="mut sm" />
        </footer>
      </div>
    </div>
  );
}
