import Link from "next/link";
import type { Metadata } from "next";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { CopyButton } from "@/components/CopyButton";
import { connectionForStaff, dmsAllowed } from "@/lib/manychat-server";
import { dueClients } from "@/lib/nudges";
import { loadNudgeData } from "@/lib/nudges-server";

export const metadata: Metadata = { title: "Grow" };

function Chev() {
  return <span className="chev" aria-hidden="true">›</span>;
}

export default async function GrowPage() {
  const { supabase, business: b, me } = await requireBusiness();
  const link = `${siteUrl()}${myLinkPath(b, me)}`;

  // DM booking status for its row: on, ready to turn on, or needs a plan.
  let dm: { sub: string; pill: React.ReactNode };
  const allowed = await dmsAllowed(b);
  if (!allowed) {
    dm = { sub: "Clients DM “BOOK” and get your open times. Pro plan.", pill: <span className="pill d">Pro</span> };
  } else {
    const { conn, missing } = await connectionForStaff(me.id);
    if (missing) dm = { sub: "Needs a database update first", pill: null };
    else if (conn) dm = { sub: conn.last_used_at ? "Answering your Instagram and Facebook DMs" : "Finish setup in ManyChat", pill: <span className="pill a">On</span> };
    else dm = { sub: "Clients DM “BOOK” and get your open times", pill: <span className="pill">Off</span> };
  }

  // How many clients are due back, for the rebooking row.
  const nudges = allowed ? await loadNudgeData(supabase, b, me) : null;
  const due = nudges && !nudges.missing ? dueClients(nudges.clients, nudges.services, nudges.today).due.length : 0;
  const proPill = <span className="pill d">Pro</span>;

  return (
    <div className="pad">
      <h1>Grow</h1>
      <p className="mut sm">Get more bookings and keep your calendar full.</p>

      <div className="card mt16">
        <b>Your booking link</b>
        <div className="sm mut link-line">{link.replace(/^https?:\/\//, "")}</div>
        <div className="g2 mt8">
          <CopyButton text={link} small />
          <Link className="btn ghost sm block center" href="/app/share">QR code</Link>
        </div>
        <p className="mut sm" style={{ margin: "8px 0 0" }}>Put it in your Instagram bio, Google profile and texts.</p>
      </div>

      <h3 className="grp">Switching from another app?</h3>
      <div className="menu">
        <Link href="/app/clients/import">
          <span className="t"><b>Bring your clients</b><span>Import your list from Booksy, Square, Vagaro or a spreadsheet</span></span>
          <Chev />
        </Link>
        <Link href="/app/grow/switch">
          <span className="t"><b>Tell clients you moved</b><span>Ready-made text and Instagram post with your link</span></span>
          <Chev />
        </Link>
      </div>

      <h3 className="grp">Get more bookings</h3>
      <div className="menu">
        <Link href="/app/grow/rebook">
          <span className="t"><b>Rebooking reminders</b><span>Text clients when it&rsquo;s time to come back</span></span>
          {!allowed ? proPill : due > 0 && <span className="pill a">{due} due</span>}
          <Chev />
        </Link>
        <Link href="/app/grow/gaps">
          <span className="t"><b>Fill empty spots</b><span>Offer an open time to the clients most likely to want it</span></span>
          {!allowed && proPill}
          <Chev />
        </Link>
        <Link href="/app/grow/dm">
          <span className="t"><b>Instagram DM booking</b><span>{dm.sub}</span></span>
          {dm.pill}
          <Chev />
        </Link>
        <Link href="/app/photos">
          <span className="t"><b>Show your work</b><span>Photos with a &ldquo;Book this look&rdquo; button</span></span>
          <Chev />
        </Link>
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
