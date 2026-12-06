import Link from "next/link";
import type { Metadata } from "next";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { CopyButton } from "@/components/CopyButton";
import { connectionForStaff, dmsAllowed } from "@/lib/manychat-server";

export const metadata: Metadata = { title: "Grow" };

const SOON = [
  ["Fill empty spots", "Text clients when a time opens up"],
  ["Rebooking reminders", "Remind clients when it’s time to come back"],
];

function Chev() {
  return <span className="chev" aria-hidden="true">›</span>;
}

export default async function GrowPage() {
  const { business: b, me } = await requireBusiness();
  const link = `${siteUrl()}${myLinkPath(b, me)}`;

  // DM booking status for its row: on, ready to turn on, or needs a plan.
  let dm: { sub: string; pill: React.ReactNode };
  if (!(await dmsAllowed(b))) {
    dm = { sub: "Clients DM “BOOK” and get your open times. Pro plan.", pill: <span className="pill d">Pro</span> };
  } else {
    const { conn, missing } = await connectionForStaff(me.id);
    if (missing) dm = { sub: "Needs a database update first", pill: null };
    else if (conn) dm = { sub: conn.last_used_at ? "Answering your Instagram and Facebook DMs" : "Finish setup in ManyChat", pill: <span className="pill a">On</span> };
    else dm = { sub: "Clients DM “BOOK” and get your open times", pill: <span className="pill">Off</span> };
  }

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

      <h3 className="grp">Coming soon</h3>
      <div className="menu soon">
        {SOON.map(([t, d]) => (
          <div key={t}>
            <span className="t"><b>{t}</b><span>{d}</span></span>
            <span className="pill soon">Soon</span>
          </div>
        ))}
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
