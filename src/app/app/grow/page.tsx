import Link from "next/link";
import type { Metadata } from "next";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { CopyButton } from "@/components/CopyButton";

export const metadata: Metadata = { title: "Grow" };

const SOON = [
  ["Fill empty spots", "When a time opens up, text clients who like that day and time. Coming soon."],
  ["Rebooking reminders", "Remind each client when it's time for their next visit, based on the service. Coming soon."],
  ["Instagram and Facebook DMs", "Answer \"BOOK\", \"PRICE\" and \"HOURS\" automatically with your own ManyChat account (Pro plan). Coming soon."],
];

export default async function GrowPage() {
  const { business: b, me } = await requireBusiness();
  const link = `${siteUrl()}${myLinkPath(b, me)}`;
  return (
    <div className="pad">
      <h1>Grow</h1>
      <p className="mut sm">Get more bookings and keep your calendar full.</p>
      <div className="card mt16">
        <b>Your booking link</b>
        <p className="sm" style={{ margin: "6px 0" }}>{link.replace(/^https?:\/\//, "")}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <CopyButton text={link} />
          <Link className="btn ghost sm" href="/app/share">QR code and sharing</Link>
        </div>
        <p className="mut sm">Put it in your Instagram bio, Google profile and texts.</p>
      </div>
      <div className="card mt16">
        <b>Show your work</b>
        <p className="mut sm" style={{ margin: "6px 0" }}>Clients book more when they see your work. Add photos with a &ldquo;Book this look&rdquo; button.</p>
        <Link className="btn sm" href="/app/photos">Manage photos</Link>
      </div>
      {SOON.map(([t, d]) => (
        <div key={t} className="card mt16 soon">
          <b>{t}</b> <span className="pill">Soon</span>
          <p className="mut sm" style={{ margin: "6px 0 0" }}>{d}</p>
        </div>
      ))}
    </div>
  );
}
