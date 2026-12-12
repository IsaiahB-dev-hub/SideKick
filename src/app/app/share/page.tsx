import Link from "next/link";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { QrCode } from "@/components/QrCode";
import { CopyButton } from "@/components/CopyButton";
import { CARD_SIZES, CARD_SIZE_INFO } from "@/lib/station-card-pdf";

export const metadata: Metadata = { title: "Share your link" };

export default async function Share({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { business: b, me, isOwner } = await requireBusiness();
  const { welcome } = await searchParams;
  const link = `${siteUrl()}${myLinkPath(b, me)}`;
  return (
    <div className="pad">
      {!welcome && <BackLink href="/app/grow" label="Grow" smart />}
      <h1>{welcome ? "You’re live" : "Share your link"}</h1>
      <p className="mut">Put this link in your Instagram bio and print the QR for your station. Bookings land on your calendar.</p>
      <div className="qr mt16">
        <h2>{isOwner ? b.business_name : `${me.name} at ${b.business_name}`}</h2>
        <QrCode text={link} />
        <b>{link.replace(/^https?:\/\//, "")}</b>
      </div>
      <div className="g2 mt16">
        <CopyButton text={link} />
        <a className="btn ghost" href={link} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>Open it</a>
      </div>
      <section className="sc mt24" aria-labelledby="sc-h">
        <h2 id="sc-h">Print a station card</h2>
        <p className="mut">Clients scan it at your chair and land on your booking page. No app to download.</p>
        <div className="sc-opts">
          {CARD_SIZES.map((s) => (
            <a key={s} className="sc-opt" href={`/app/share/card?size=${s}`} target="_blank" rel="noreferrer">
              <span className={`sc-pic sc-${s}`} aria-hidden="true"><i /></span>
              <span className="sc-txt">
                <b>{CARD_SIZE_INFO[s].label}</b>
                <small>{CARD_SIZE_INFO[s].detail}</small>
              </span>
              <span className="sc-go">Print</span>
            </a>
          ))}
        </div>
        <p className="mut sm mt8">Opens a PDF. Print it at 100% (&ldquo;Actual size&rdquo;) so the QR scans well.</p>
      </section>
      {welcome && <Link className="btn block mt16" href="/app">Open my calendar</Link>}
    </div>
  );
}
