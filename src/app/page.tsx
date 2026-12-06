import Link from "next/link";
import { Logo } from "@/components/Logo";
import Image from "next/image";
import { Pricing } from "@/components/Pricing";
import { LegalLinks } from "@/components/LegalLinks";
import { LEGAL } from "@/lib/legal";
import { plansOpenAt, plansOpenLabel } from "@/lib/launch";

export default function Home() {
  return (
    <div className="app landing">
      <header className="top">
        <Logo />
        <span className="sp" />
        <Link href="/login" className="btn ghost sm">Sign in</Link>
      </header>
      <main>
        <section className="hero">
          <h1>Booking made easy. Keep every dollar.</h1>
          <p className="mut" style={{ maxWidth: "70%" }}>
            Online booking for barbers, stylists, nail techs, lash artists and every beauty pro. One flat monthly price. We never take a percentage from you or your clients.
          </p>
          <p className="sm mut" style={{ maxWidth: "70%", margin: "6px 0 0" }}>
            Card deposits and no-show fees run through your own Stripe account, so Stripe&rsquo;s standard card processing fees apply. Those go to Stripe, not us.
          </p>
          <p className="sm mut" style={{ maxWidth: "70%", margin: "10px 0 0" }}>
            Made for barbers, hair stylists, braiders, nail techs, lash and brow artists, makeup artists, estheticians, and the salons and shops they work in.
          </p>
          <Link href="/signup" className="btn mt16">Get started</Link>
          <Image className="mascot" src="/brand/app-icon.png" alt="" width={150} height={150} />
        </section>
        <section className="pad">
          <h2 style={{ margin: "4px 0 12px" }}>Everything you need to stay booked</h2>
          <div className="features">
            {[
              ["Your own booking link", "Clients pick a service and an open time and book in seconds. Share it in your bio or print the QR code."],
              ["Deposits and no-show fees", "Collect a deposit at booking and charge no-shows in one tap. The money goes straight to your own Stripe account, never through SideKick."],
              ["Calendar that can't double-book", "Day and week views, blocked time, and cleanup buffers. Two people can't grab the same slot."],
              ["Clients and history", "Every client's visits, spend and private notes, in one place."],
              ["Works like an app", "Add it to your phone's home screen. No download needed."],
              ["One flat price", "No commission, no booking fees, no cut of new clients. Ever."],
            ].map(([t, d]) => (
              <div className="card" key={t}>
                <b>{t}</b>
                <p className="mut sm" style={{ margin: "6px 0 0" }}>{d}</p>
              </div>
            ))}
          </div>
          <Link href="/signup" className="btn mt16">Get started</Link>
        </section>
        <section className="pad">
          <Pricing openAt={plansOpenAt()} openLabel={plansOpenLabel()} />
          <p className="foot mut">© {new Date().getFullYear()} {LEGAL.legalName}</p>
          <LegalLinks className="foot mut sm" />
        </section>
      </main>
    </div>
  );
}
