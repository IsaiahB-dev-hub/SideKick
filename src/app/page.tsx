import Link from "next/link";
import Image from "next/image";

type Plan = { name: string; price: number; blurb: string; feats: string[]; note?: string; on?: boolean; plus?: boolean };

const PLANS: Plan[] = [
  { name: "Solo", price: 19, blurb: "Everything one pro needs to fill the chair.", feats: ["Your own booking link and QR", "Calendar, clients and notes", "Deposits and no-show fees", "Text reminders"] },
  { name: "Pro", price: 39, blurb: "Turn Instagram and Facebook DMs into bookings.", feats: ["Everything in Solo", "DM auto-replies that connect to your own ManyChat account", "Comment-to-DM booking (through your ManyChat)", "Gap filler and rebooking nudges"], note: "ManyChat is a separate service with its own plan. SideKick plugs into it.", on: true },
  { name: "Shop", price: 59, blurb: "For a shop with several chairs.", feats: ["Everything in Pro", "Multiple pros on one page", "Chair rent or commission tracking"], plus: true },
];

export default function Home() {
  return (
    <div className="app landing">
      <header className="top">
        <Link href="/" className="logo" aria-label="SideKick home">
          <Image src="/brand/logo.png" alt="SideKick" width={112} height={42} priority />
        </Link>
        <span className="sp" />
        <Link href="/login" className="btn ghost sm">Sign in</Link>
      </header>
      <main>
        <section className="hero">
          <h1>Booking made easy. Keep every dollar.</h1>
          <p className="mut" style={{ maxWidth: "70%" }}>
            Online booking for barbers, stylists and every appointment pro. One flat monthly price. We never take a percentage from you or your clients.
          </p>
          <Link href="/signup" className="btn mt16">Start free</Link>
          <Image className="mascot" src="/brand/mark.png" alt="" width={170} height={170} />
        </section>
        <section className="pad">
          <h2>Plans</h2>
          <div style={{ display: "grid", gap: 12 }}>
            {PLANS.map((p) => (
              <div key={p.name} className={`card tier${p.on ? " on" : ""}`}>
                <div className="row">
                  <b style={{ fontSize: 18 }}>{p.name}</b>
                  {p.on && <span className="pill a">Most popular</span>}
                </div>
                <div className="big2">${p.price}{p.plus ? "+" : ""}<small> / month</small></div>
                <p className="mut sm">{p.blurb}</p>
                <ul className="feat">{p.feats.map((f) => <li key={f}>{f}</li>)}</ul>
                {p.note && <p className="mut sm mt8">{p.note}</p>}
              </div>
            ))}
          </div>
          <div className="card mt16">
            <b>0% commission. Always.</b>
            <p className="sm mut">No booking fees, no &ldquo;new client&rdquo; cut. The price your client sees is the price they pay you.</p>
          </div>
          <p className="foot mut">© SideKick</p>
        </section>
      </main>
    </div>
  );
}
