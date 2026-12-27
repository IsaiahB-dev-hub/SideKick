import Link from "next/link";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { NudgeList, type NudgeRow } from "@/components/NudgeList";
import { NudgeLocked, NudgeMissing, QuietNote, TextingRules } from "@/components/NudgeNotes";
import { bookingPath, loadPublicBusiness } from "@/lib/booking";
import { canTakeBookings } from "@/lib/access";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { dmsAllowed } from "@/lib/manychat-server";
import { agoText, defaultTemplate, dueClients, dueLabel, type Candidate } from "@/lib/nudges";
import { loadNudgeData } from "@/lib/nudges-server";

export const metadata: Metadata = { title: "Rebooking reminders" };

const SHOW = 25;

export default async function RebookPage() {
  const { supabase, business: b, me, isOwner } = await requireBusiness();
  const head = (
    <>
      <BackLink href="/app/grow" label="Grow" smart />
      <h1>Rebooking reminders</h1>
      <p className="mut sm">Clients who are due back and haven&rsquo;t booked. Tap to text them your link.</p>
    </>
  );
  if (!(await dmsAllowed(b))) return <div className="pad">{head}<NudgeLocked isOwner={isOwner} /></div>;

  const [d, pb] = await Promise.all([loadNudgeData(supabase, b, me), loadPublicBusiness(b.handle, me.slug)]);
  if (d.missing) return <div className="pad">{head}<NudgeMissing /></div>;

  const page = `${siteUrl()}${pb ? bookingPath(pb) : myLinkPath(b, me)}`;
  const { due, soon } = dueClients(d.clients, d.services, d.today);
  const row = (c: Candidate): NudgeRow => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    sub: `${c.serviceName} · ${agoText(c.daysSince)} ago`,
    pill: dueLabel(c.dueIn),
    hot: c.dueIn <= 0,
    vars: { ago: agoText(c.daysSince), service: c.serviceName, link: c.serviceId ? `${page}?service=${c.serviceId}` : page },
  });

  return (
    <div className="pad">
      {head}
      {!canTakeBookings(b) && <p className="err" role="alert">Your booking page is off, so the link in these texts won&rsquo;t work yet. <Link href="/app/settings#plan">Pick a plan</Link> first.</p>}
      <QuietNote minutes={d.minutes} />
      {d.messaged > 0 && (
        <div className="g2 mt16">
          <div className="card"><div className="mut sm">Messaged, 30 days</div><b style={{ fontSize: 22 }}>{d.messaged}</b></div>
          <div className="card"><div className="mut sm">Booked after</div><b style={{ fontSize: 22, color: "var(--mint)" }}>{d.booked}</b></div>
        </div>
      )}
      {due.length + soon.length ? (
        <NudgeList
          kind="rebook"
          template={defaultTemplate("rebook", me.name || b.pro_name, b.business_name)}
          groups={[
            { title: "Due now", rows: due.slice(0, SHOW).map(row), more: Math.max(0, due.length - SHOW) },
            { title: "Due this week", rows: soon.slice(0, SHOW).map(row), more: Math.max(0, soon.length - SHOW) },
          ]}
        />
      ) : (
        <div className="card mt16">
          <b>No one is due right now</b>
          <p className="mut sm" style={{ margin: "4px 0 0" }}>Mark visits done on your calendar and clients show up here when it&rsquo;s time to come back.</p>
        </div>
      )}
      {d.unmarked > 0 && (
        <p className="mut sm mt16">
          {d.unmarked === 1 ? "1 past visit isn’t" : `${d.unmarked} past visits aren’t`} marked done, so {d.unmarked === 1 ? "that client" : "those clients"} may be missing here. <Link href="/app?view=week">Open your calendar</Link>
        </p>
      )}
      <p className="mut sm">How soon someone is due comes from &ldquo;Rebook every&rdquo; on each service. <Link href="/app/setup/services">Change it</Link></p>
      <TextingRules />
      <div style={{ height: 24 }} />
    </div>
  );
}
