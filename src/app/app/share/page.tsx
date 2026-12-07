import Link from "next/link";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { QrCode } from "@/components/QrCode";
import { CopyButton } from "@/components/CopyButton";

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
      {welcome && <Link className="btn block mt16" href="/app">Open my calendar</Link>}
    </div>
  );
}
