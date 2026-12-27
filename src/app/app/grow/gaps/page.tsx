import Link from "next/link";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { CopyButton } from "@/components/CopyButton";
import { NudgeList, type NudgeRow } from "@/components/NudgeList";
import { NudgeLocked, NudgeMissing, QuietNote, TextingRules } from "@/components/NudgeNotes";
import { availability, bookingPath, loadPublicBusiness } from "@/lib/booking";
import { canTakeBookings } from "@/lib/access";
import { requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { dmsAllowed } from "@/lib/manychat-server";
import { agoText, defaultTemplate, dueLabel, gapClients, openWindows, SOON_DAYS, whenPhrase } from "@/lib/nudges";
import { loadNudgeData } from "@/lib/nudges-server";
import { addDays, DAY_LONG, fmtDay, fmtDuration, fmtShortTime, fmtTime, isDay, weekdayOf } from "@/lib/time";

export const metadata: Metadata = { title: "Fill empty spots" };

const DAYS = 7;
const SHOW = 20;

export default async function GapsPage({ searchParams }: { searchParams: Promise<{ day?: string; t?: string; svc?: string }> }) {
  const sp = await searchParams;
  const { supabase, business: b, me, isOwner } = await requireBusiness();
  const intro = (
    <>
      <h1>Fill empty spots</h1>
      <p className="mut sm">Pick an open time and SideKick finds the clients most likely to want it.</p>
    </>
  );
  const back = <BackLink href="/app/grow" label="Grow" smart />;
  if (!(await dmsAllowed(b))) return <div className="pad">{back}{intro}<NudgeLocked isOwner={isOwner} /></div>;
  const pb = await loadPublicBusiness(b.handle, me.slug);
  if (!pb || !canTakeBookings(b)) {
    return (
      <div className="pad">{back}{intro}
        <p className="err" role="alert">Clients can&rsquo;t book with you online yet, so there&rsquo;s no link to send. {isOwner ? <Link href="/app/settings#plan">Check your plan</Link> : "Ask your shop owner."}</p>
      </div>
    );
  }
  if (!pb.services.length) {
    return <div className="pad">{back}{intro}<p className="mut mt16">Add a service first. <Link href="/app/setup/services">Open services</Link></p></div>;
  }

  const shortest = Math.min(...pb.services.map((s) => s.duration_min));
  const open = await availability(pb, shortest);
  const day = isDay(sp.day) && open.days.includes(sp.day) ? sp.day : null;
  const t = Number(sp.t);
  const windows = day ? openWindows(open.slots[day], shortest) : [];
  const picked = day && sp.t && Number.isInteger(t) ? windows.find((w) => t >= w.start && t + shortest <= w.end) : undefined;
  const dayName = (d: string) => (d === open.today ? "Today" : d === addDays(open.today, 1) ? "Tomorrow" : DAY_LONG[weekdayOf(d)]);

  // Step 1: pick an open time.
  if (!day || !picked || !open.slots[day].includes(t)) {
    const days = open.days.slice(0, DAYS).map((d) => ({ d, windows: openWindows(open.slots[d], shortest) })).filter((x) => x.windows.length);
    return (
      <div className="pad">
        {back}
        {intro}
        {sp.day && sp.t && <p className="err" role="status">That time isn&rsquo;t open anymore. Pick another.</p>}
        {days.map(({ d, windows: ws }) => (
          <section key={d}>
            <h3 className="grp">{dayName(d)}, {fmtDay(d, { month: "short", day: "numeric" })}</h3>
            <div className="menu">
              {ws.map((w) => (
                <Link key={w.start} href={`/app/grow/gaps?day=${d}&t=${w.start}`}>
                  <span className="t"><b>{fmtTime(w.start)} to {fmtTime(w.end)}</b><span>{fmtDuration(w.end - w.start)} open</span></span>
                  <span className="chev" aria-hidden="true">›</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
        {!days.length && (
          <div className="card mt16"><b>You&rsquo;re full for the next {DAYS} days</b><p className="mut sm" style={{ margin: "4px 0 0" }}>When a client cancels, the open time shows up here.</p></div>
        )}
        <div style={{ height: 24 }} />
      </div>
    );
  }

  // Step 2: pick the service and start time, then message clients.
  const fits = pb.services.filter((s) => t + s.duration_min <= picked.end);
  const svc = fits.find((s) => s.id === sp.svc) ?? fits[0];
  const starts = (await availability(pb, svc.duration_min)).slots[day].filter((x) => x >= picked.start && x + svc.duration_min <= picked.end);
  const d = await loadNudgeData(supabase, b, me);
  const url = (o: { t?: number; svc?: string }) => `/app/grow/gaps?day=${day}&t=${o.t ?? t}&svc=${o.svc ?? svc.id}`;
  const when = whenPhrase(day, t, open.today);
  const page = `${siteUrl()}${bookingPath(pb)}`;
  const link = `${page}?service=${svc.id}&day=${day}&time=${t}`;
  const people = d.missing ? [] : gapClients(d.clients, d.services, d.today);
  const rows: NudgeRow[] = people.slice(0, SHOW).map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    sub: `${c.visits} visit${c.visits === 1 ? "" : "s"} · last ${agoText(c.daysSince)} ago`,
    pill: c.dueIn <= SOON_DAYS ? dueLabel(c.dueIn) : "Regular",
    hot: c.dueIn <= 0,
    vars: { when, service: svc.name, link },
  }));
  const story = `OPENING ${when.replace(/ at /, " · ").toUpperCase()}\n${svc.name} with ${me.name.trim().split(/\s+/)[0]}\nFirst to book gets it 👇\n${page.replace(/^https?:\/\//, "")}`;

  return (
    <div className="pad">
      <BackLink href="/app/grow/gaps" label="Open times" />
      <h1>{dayName(day)} at {fmtTime(t)}</h1>
      <p className="mut sm">Open from {fmtTime(picked.start)} to {fmtTime(picked.end)}. Choose what to offer, then text the people below.</p>
      <QuietNote minutes={d.minutes} />

      <h3 className="grp">Service</h3>
      <div className="chips nudge-chips wrap">
        {fits.map((s) => <Link key={s.id} replace scroll={false} className={`chip${s.id === svc.id ? " on" : ""}`} href={url({ svc: s.id })}>{s.name}</Link>)}
      </div>
      {starts.length > 1 && (
        <>
          <h3 className="grp">Start time</h3>
          <div className="chips nudge-chips">
            {starts.map((x) => <Link key={x} replace scroll={false} className={`chip${x === t ? " on" : ""}`} href={url({ t: x })}>{fmtShortTime(x)}</Link>)}
          </div>
        </>
      )}

      {d.missing ? (
        <NudgeMissing />
      ) : rows.length ? (
        <NudgeList
          key={link}
          kind="gap"
          template={defaultTemplate("gap", me.name || b.pro_name, b.business_name)}
          groups={[{ title: "Best people to ask", rows, more: Math.max(0, people.length - SHOW) }]}
        />
      ) : (
        <div className="card mt16"><b>No one to text yet</b><p className="mut sm" style={{ margin: "4px 0 0" }}>Clients show up here after a visit you mark done. You can still post the opening below.</p></div>
      )}

      <h3 className="grp">Post it</h3>
      <div className="card">
        <b>Instagram story</b>
        <div className="note mt8">{story}</div>
        <div className="g2 mt8">
          <CopyButton text={story} label="Copy words" share={false} small />
          <CopyButton text={link} label="Copy link" share={false} small />
        </div>
        <p className="mut sm" style={{ margin: "8px 0 0" }}>Add a Link sticker with the copied link so people land right on this time.</p>
      </div>
      <TextingRules />
      <div style={{ height: 24 }} />
    </div>
  );
}
