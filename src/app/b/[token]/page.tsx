import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { availability, hoursUntil, loadByToken } from "@/lib/booking";
import { cancelAction, rescheduleAction } from "@/lib/actions/book";
import { SlotPicker } from "@/components/SlotPicker";
import { isSupabaseConfigured } from "@/lib/env";
import { money } from "@/lib/money";
import { firstName } from "@/lib/text";
import { fmtDay, fmtTime, isDay, weekdayOf, zonedParts } from "@/lib/time";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

type Search = { new?: string; moved?: string; cancelled?: string; err?: string; pick?: string; day?: string; time?: string };

export default async function ManageBooking({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Search> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!isSupabaseConfigured) notFound();
  const r = await loadByToken(token);
  if (!r) notFound();
  const { appt, pb } = r;
  const b = pb.business;
  const tz = b.timezone;
  const start = zonedParts(new Date(appt.starts_at), tz);
  const when = `${fmtDay(start.day, { weekday: "long", month: "long", day: "numeric" })} at ${fmtTime(start.minutes)}`;
  const pro = firstName(b.pro_name);
  const hrs = hoursUntil(appt.starts_at);
  const live = appt.status === "booked" && hrs > 0;
  const free = hrs >= b.cancel_window_hours;
  const self = `/b/${token}`;

  // Picking a new time
  if (live && free && sp.pick) {
    const dur = Math.round((Date.parse(appt.ends_at) - Date.parse(appt.starts_at)) / 60e3);
    const av = await availability(pb, dur, { excludeId: appt.id });
    const day = isDay(sp.day) && av.days.includes(sp.day) ? sp.day : av.days.find((d) => av.slots[d].length) ?? av.today;
    const time = Number(sp.time);
    if (sp.time && (av.slots[day] ?? []).includes(time)) {
      return (
        <div className="app">
          <main className="pad">
            <Link className="back" href={`${self}?pick=1&day=${day}`}>‹ Back</Link>
            <h1>Move your booking?</h1>
            <p className="mut">From {when}</p>
            <p><b>To {fmtDay(day, { weekday: "long", month: "long", day: "numeric" })} at {fmtTime(time)}</b></p>
            <form action={rescheduleAction}>
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="day" value={day} />
              <input type="hidden" name="time" value={time} />
              <button className="btn block mt16">Move it</button>
            </form>
          </main>
        </div>
      );
    }
    return (
      <div className="app">
        <main className="pad">
          <Link className="back" href={self}>‹ Back</Link>
          <h1>Pick a new time</h1>
          <p className="mut">{appt.service_name} with {pro}</p>
          <SlotPicker
            days={av.days}
            slots={av.slots}
            selected={day}
            closedDays={new Set(av.days.filter((d) => !pb.hours[weekdayOf(d)]))}
            dayHref={(d) => `${self}?pick=1&day=${d}`}
            slotHref={(t) => `${self}?pick=1&day=${day}&time=${t}`}
          />
        </main>
      </div>
    );
  }

  const headline =
    appt.status === "cancelled" ? "Booking cancelled" : sp.moved ? "You’re moved" : appt.status === "booked" ? (sp.new ? "You’re booked" : "Your booking") : "Your booking";

  return (
    <div className="app">
      <main className="pad">
        {appt.status === "booked" && (sp.new || sp.moved) && (
          <div className="ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg></div>
        )}
        <h1>{headline}</h1>
        {sp.err && <p className="err" role="alert">{sp.err}</p>}
        <p>
          {appt.service_name} with {pro}
          <br />
          <b style={appt.status === "cancelled" ? { textDecoration: "line-through" } : undefined}>{when}</b>
        </p>
        <p className="mut sm">{b.business_name}{b.city ? `, ${b.city}` : ""} · {money(appt.price_cents)}</p>

        {live && (
          <>
            <div className="card mt16">
              <p className="sm" style={{ margin: 0 }}>
                {free
                  ? `Free to change until ${b.cancel_window_hours} hours before your appointment.`
                  : `You're inside the ${b.cancel_window_hours}-hour window. To move it, ${b.phone ? `text ${b.phone}` : "contact the shop"}.`}
              </p>
            </div>
            <div className="acts">
              {free && <Link className="btn ghost block" href={`${self}?pick=1`}>Reschedule</Link>}
              <form action={cancelAction}>
                <input type="hidden" name="token" value={token} />
                <button className="btn warn block">Cancel booking</button>
              </form>
            </div>
            <p className="mut sm mt16">Save this page. It&rsquo;s your link to change or cancel.</p>
          </>
        )}
        <div className="acts">
          <Link className="btn ghost block" href={`/${b.handle}`}>{appt.status === "cancelled" ? "Book again" : `Back to ${b.business_name}`}</Link>
        </div>
      </main>
    </div>
  );
}
