import Link from "next/link";
import { BackLink } from "@/components/BackLink";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { availability, bookingPath, hoursUntil, loadByToken } from "@/lib/booking";
import { finalizeCheckout, releaseHold } from "@/lib/payments";
import { cancelAction, rescheduleAction } from "@/lib/actions/book";
import { SlotPicker } from "@/components/SlotPicker";
import { isSupabaseConfigured } from "@/lib/env";
import { isEmailConfigured } from "@/lib/email";
import { money } from "@/lib/money";
import { firstName } from "@/lib/text";
import { canReview, savedList, type PickedProduct } from "@/lib/extras";
import { fmtDay, fmtTime, isDay, weekdayOf, zonedParts } from "@/lib/time";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

type Search = { new?: string; moved?: string; cancelled?: string; err?: string; pick?: string; day?: string; time?: string; paid?: string; session_id?: string; checkout?: string };

export default async function ManageBooking({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Search> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!isSupabaseConfigured) notFound();
  let r = await loadByToken(token);
  if (!r) notFound();
  // Coming back from Stripe Checkout: confirm the payment, or let go of the held time.
  const account = r.appt.stripe_account_id ?? r.pb.business.stripe_account_id;
  if (r.appt.status === "pending" && account) {
    if (sp.session_id && sp.session_id === r.appt.stripe_checkout_session_id) {
      // Use what finalize returns: re-reading here would get Next's memoized (stale) response.
      const updated = await finalizeCheckout(sp.session_id, account);
      if (updated) r = { ...r, appt: { ...r.appt, ...updated } };
    } else if (sp.checkout === "cancelled") {
      await releaseHold(r.appt.id);
      r = { ...r, appt: { ...r.appt, status: "cancelled" } };
    }
  }
  const { appt, pb } = r;
  const b = pb.business;
  const tz = b.timezone;
  const start = zonedParts(new Date(appt.starts_at), tz);
  const when = `${fmtDay(start.day, { weekday: "long", month: "long", day: "numeric" })} at ${fmtTime(start.minutes)}`;
  const pro = firstName(pb.staff.name);
  const hrs = hoursUntil(appt.starts_at);
  const live = appt.status === "booked" && hrs > 0;
  const free = hrs >= b.cancel_window_hours;
  // Online moves only while this pro still takes online bookings. Cancelling always works.
  const movable = r.canMove && free;
  const self = `/b/${token}`;

  // Picking a new time
  if (live && movable && sp.pick) {
    const dur = Math.round((Date.parse(appt.ends_at) - Date.parse(appt.starts_at)) / 60e3);
    const av = await availability(pb, dur, { excludeId: appt.id });
    const day = isDay(sp.day) && av.days.includes(sp.day) ? sp.day : av.days.find((d) => av.slots[d].length) ?? av.today;
    const time = Number(sp.time);
    if (sp.time && (av.slots[day] ?? []).includes(time)) {
      return (
        <div className="app">
          <main className="pad">
            <BackLink href={`${self}?pick=1&day=${day}`} />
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
          <BackLink href={self} />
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

  if (appt.status === "pending") {
    return (
      <div className="app">
        <main className="pad">
          <h1>Finish paying to book</h1>
          <p>{appt.service_name} with {pro}<br /><b>{when}</b></p>
          <p className="mut">Your time is held for a few minutes while you pay. If you closed the payment page, start again.</p>
          <form action={cancelAction} className="acts">
            <input type="hidden" name="token" value={token} />
            <button className="btn ghost block">Start over</button>
          </form>
        </main>
      </div>
    );
  }

  const abandoned = appt.status === "cancelled" && sp.checkout === "cancelled";
  const headline = abandoned
    ? "Not booked yet"
    : appt.status === "cancelled"
      ? "Booking cancelled"
      : sp.moved
        ? "You’re moved"
        : appt.status === "booked" && (sp.new || sp.paid)
          ? "You’re booked"
          : "Your booking";

  return (
    <div className="app">
      <main className="pad">
        {appt.status === "booked" && (sp.new || sp.moved || sp.paid) && (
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
        {savedList<PickedProduct>(appt.products).length > 0 && (
          <p className="sm">Picking up at your visit: {savedList<PickedProduct>(appt.products).map((p) => `${p.name} (${money(p.price_cents)})`).join(", ")}. Pay in person.</p>
        )}
        {abandoned && <p className="mut">You left the payment page, so this time wasn&rsquo;t booked. You can pick a time again.</p>}
        {appt.deposit_status === "paid" && <p className="good">{money(appt.deposit_cents)} deposit paid. It comes off your total.</p>}
        {appt.status === "booked" && appt.deposit_status === "none" && !appt.card_saved && <p className="good">Nothing to pay now. Pay {money(appt.price_cents)} at the shop.</p>}
        {appt.status === "booked" && appt.deposit_status !== "paid" && appt.card_saved && <p className="good">Card saved. You won&rsquo;t be charged unless you miss your appointment.</p>}
        {appt.deposit_status === "refunded" && <p className="good">Your {money(appt.deposit_cents)} deposit was refunded. It can take 5 to 10 days to show up.</p>}
        {appt.deposit_status === "kept" && <p className="mut">The {money(appt.deposit_cents)} deposit was kept because this was inside the {b.cancel_window_hours}-hour window.</p>}

        {live && (
          <>
            <div className="card mt16">
              <p className="sm" style={{ margin: 0 }}>
                {free
                  ? movable
                    ? `Free to change until ${b.cancel_window_hours} hours before your appointment.`
                    : `Free to cancel until ${b.cancel_window_hours} hours before your appointment. To move it, ${b.phone ? `text ${b.phone}` : "contact the shop"}.`
                  : `You're inside the ${b.cancel_window_hours}-hour window. To move it, ${b.phone ? `text ${b.phone}` : "contact them"}.`}
                {appt.deposit_status === "paid" && (free ? " Cancel before then and your deposit comes back." : " If you cancel now, the deposit is kept.")}
              </p>
            </div>
            <div className="acts">
              <a className="btn block" href={`${self}/calendar`}>Add to calendar</a>
              {movable && <Link className="btn ghost block" href={`${self}?pick=1`}>Reschedule</Link>}
              <form action={cancelAction}>
                <input type="hidden" name="token" value={token} />
                <button className="btn warn block">Cancel booking</button>
              </form>
            </div>
            <p className="mut sm mt16">
              {appt.clients?.email && isEmailConfigured() && (sp.new || sp.paid)
                ? <>We emailed this to {appt.clients.email}, with a link to change or cancel.</>
                : <>Save this page. It&rsquo;s your link to change or cancel.</>}
            </p>
          </>
        )}
        {canReview(appt) && pb.staff.show_reviews !== false && (
          <div className="card mt16">
            <b>How was your visit?</b>
            <p className="sm mut" style={{ margin: "4px 0 10px" }}>Leave {pro} an honest review. It takes a minute.</p>
            <Link className="btn sm" href={`${self}/review`}>Leave a review</Link>
          </div>
        )}
        <div className="acts">
          <Link className="btn ghost block" href={r.canMove ? bookingPath(pb) : `/${b.handle}`}>{appt.status === "cancelled" ? "Book again" : `Back to ${b.business_name}`}</Link>
        </div>
      </main>
    </div>
  );
}
