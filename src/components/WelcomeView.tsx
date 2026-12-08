import Link from "next/link";
import { SUPPORT_INSTAGRAM, SUPPORT_INSTAGRAM_URL } from "@/lib/support";
import { BRAND_TAGLINE, type FirstMove } from "@/lib/welcome";
import type { FounderStatus } from "@/lib/founders";
import { Logo } from "./Logo";
import { QrCode } from "./QrCode";
import { CopyButton } from "./CopyButton";
import { Confetti } from "./Confetti";
import { WelcomeFounder } from "./WelcomeFounder";

type Props = {
  name: string;
  businessName: string;
  isOwner: boolean;
  link: string;
  /** "Dec 14" when the booking page waits for plans to open, else null. */
  opensOn: string | null;
  /** "Dec 14" to show the plans-open card (owners, before launch), else null. */
  plansCard: string | null;
  founder: FounderStatus | null;
  moves: FirstMove[];
  /** Quiet link to the optional done-for-you setup (owners who haven't bought it). */
  setupOffer?: boolean;
};

/** The welcome screen itself: confetti, the link, founding spot, first moves, and how to reach us. */
export async function WelcomeView({ name, businessName: bn, isOwner, link, opensOn, plansCard, founder, moves, setupOffer = false }: Props) {
  let i = 0;
  const stagger = () => ({ ["--i" as string]: i++ });
  return (
    <div className="app wl">
      <Confetti />
      <header className="top">
        <Logo href="/app" />
        <span className="sp" />
        <Link className="btn ghost sm" href="/app">Skip</Link>
      </header>
      <main className="wl-main">
        <section className="wl-hero" style={stagger()}>
          <div className="wl-stamp" aria-hidden="true">{BRAND_TAGLINE}</div>
          <p className="wl-kicker">Welcome to SideKick</p>
          <h1>You&rsquo;re in, {name}! <span className="wl-wave" aria-hidden="true">🎉</span></h1>
          <p className="wl-sub">
            {isOwner ? <><b>{bn}</b> is set up.</> : <>You&rsquo;re on the team at <b>{bn}</b>.</>} Let&rsquo;s get you booked.
          </p>
        </section>

        <section id="link" className="qr wl-link" style={stagger()}>
          <div className="wl-kicker inv">Your booking link</div>
          <QrCode text={link} />
          <b className="wl-url">{link.replace(/^https?:\/\//, "")}</b>
          <div className="g3 wl-acts">
            <CopyButton text={link} share={false} label="Copy" />
            <CopyButton text={link} label="Share" />
            <a className="btn ghost center" href={link} target="_blank" rel="noreferrer">Open</a>
          </div>
          {opensOn && <p className="sm wl-note">Plans open {opensOn}. Your page starts taking bookings once you pick one, so set everything up now.</p>}
        </section>

        {founder && <WelcomeFounder status={founder} />}

        {!founder && plansCard && (
          <section className="wl-card" style={stagger()}>
            <div className="wl-kicker">Mark your calendar</div>
            <h2>Plans open {plansCard}</h2>
            <p className="mut">Set up everything for free until then. Pick a plan on launch day and your page starts taking bookings.</p>
          </section>
        )}

        <section className="wl-card" style={stagger()}>
          <div className="wl-kicker">Your first moves</div>
          <h2>Get booked faster</h2>
          <ol className="wl-moves">
            {moves.map((m) => (
              <li key={m.id} className={m.done ? "done" : ""}>
                <Link href={m.href}>
                  <span className="wl-check" aria-hidden="true">{m.done ? "✓" : ""}</span>
                  <span className="t"><b>{m.title}</b><span>{m.sub}</span></span>
                  <span className="wl-arrow" aria-hidden="true">›</span>
                </Link>
                {m.done && <span className="wl-sr">Done</span>}
              </li>
            ))}
          </ol>
          {setupOffer && (
            <p className="sm mut setup-nudge">
              Rather not do it yourself? <Link href="/app/settings#setup">Want us to set this up for you?</Link>
            </p>
          )}
        </section>

        <section className="wl-card wl-dm" style={stagger()}>
          <div className="wl-kicker">Real people, real fast</div>
          <h2>Questions? Slide in our DMs</h2>
          <p className="mut">We&rsquo;re a small team and we read every message. Ideas welcome too.</p>
          <a className="btn block center mt16" href={SUPPORT_INSTAGRAM_URL} target="_blank" rel="noreferrer">DM us @{SUPPORT_INSTAGRAM}</a>
          <Link className="btn ghost block center mt8" href="/app/help">Help &amp; support</Link>
        </section>

        <div className="wl-go">
          <Link className="btn block center" href="/app">Open my calendar →</Link>
        </div>
      </main>
    </div>
  );
}
