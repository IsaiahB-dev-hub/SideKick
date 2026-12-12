import Link from "next/link";
import { availability, bookingPath, nextOpenings, type PublicBusiness } from "@/lib/booking";
import { payeeFor, paymentPlan } from "@/lib/payments";
import { bookAction } from "@/lib/actions/book";
import { SlotPicker } from "@/components/SlotPicker";
import { money } from "@/lib/money";
import { canTakePayments } from "@/lib/stripe";
import { firstName } from "@/lib/text";
import { fmtDay, fmtDuration, fmtTime, isDay, weekdayOf } from "@/lib/time";
import { policyText } from "@/lib/types";
import { ProPage } from "@/components/ProPage";
import { pageStyle, pageWrap } from "@/lib/page-style";
import { canTakeBookings } from "@/lib/access";
import { BookingPaused } from "@/components/BookingPaused";
import { BackLink } from "@/components/BackLink";
import { KeepDetails } from "@/components/KeepDetails";

/** Back button plus "Step 2 of 3" over the booking steps. */
function StepBar({ href, step, label }: { href: string; step: number; label: string }) {
  return (
    <div className="stepbar">
      <BackLink href={href} />
      <span className="stepof">Step {step} of 3 · {label}</span>
    </div>
  );
}

export type BookingSearch = {
  service?: string; day?: string; time?: string; err?: string; name?: string; phone?: string; email?: string; note?: string;
  /** Set by DM links: where the client came from (ig or fb), and their ManyChat contact id. */
  src?: string; mc?: string;
  /** Set by the back buttons so the last pick stays marked: the service (on the pro page) and the time (on the times step). */
  last?: string; was?: string;
};

/** Keeps DM tracking (and the client's name from the DM) on every link through the booking steps. */
export function dmTrail(sp: BookingSearch) {
  const p = new URLSearchParams();
  if (sp.src === "ig" || sp.src === "fb") p.set("src", sp.src);
  if (sp.mc && /^\d{1,30}$/.test(sp.mc)) p.set("mc", sp.mc);
  if (p.size && sp.name) p.set("name", sp.name.slice(0, 80));
  return p.size ? `&${p}` : "";
}

/** The three booking steps (service, time, details) for one barber. */
export async function BookingFlow({ pb, sp }: { pb: PublicBusiness; sp: BookingSearch }) {
  const { business: b, services, staff } = pb;
  if (!canTakeBookings(b)) return <BookingPaused b={b} />;
  const payee = payeeFor(b, staff);
  // Only promise deposits once the pro can actually take card payments, and only promise
  // no-show fees when a card is actually collected (a deposit or a saved card).
  const canPay = canTakePayments(payee);
  const policyFrom = !canPay ? { ...b, deposit_value: 0, no_show_pct: 0 } : !b.deposit_value && !b.card_on_file ? { ...b, no_show_pct: 0 } : b;
  const policy = policyText(policyFrom);
  // Pay-at-the-shop services: no deposit and no card, so no fee to promise either.
  const servicePolicy = policyText({ ...b, deposit_value: 0, no_show_pct: 0 });
  const pro = firstName(staff.name);
  const svc = services.find((s) => s.id === sp.service);
  const base = bookingPath(pb);
  const trail = dmTrail(sp);
  const st = pageStyle(staff);
  const wrap = pageWrap(st);

  // Step 1: the pro's page (their look, services, work, policy)
  if (!svc) {
    const { today, soon } = await nextOpenings(pb).catch(() => ({ today: "", soon: null }));
    return (
      <div {...wrap}>
        <ProPage
          pb={pb}
          st={st}
          base={base}
          trail={trail}
          policyFrom={policyFrom}
          payNote={(s) => {
            const plan = paymentPlan(b, s, payee);
            return plan.depositCents ? ` · ${money(plan.depositCents)} deposit` : s.pay_option === "shop" ? " · Pay at the shop" : "";
          }}
          soon={soon}
          today={today}
          picked={services.some((x) => x.id === sp.last) ? { service: sp.last!, day: isDay(sp.day) ? sp.day : undefined } : undefined}
        />
      </div>
    );
  }

  const time = sp.time !== undefined ? Number(sp.time) : NaN;
  const av = await availability(pb, svc.duration_min);
  const day = isDay(sp.day) && av.days.includes(sp.day) ? sp.day : av.days.find((d) => av.slots[d].length) ?? av.today;
  const slotOpen = Number.isInteger(time) && (av.slots[day] ?? []).includes(time);

  // Step 2: pick a time
  if (!slotOpen) {
    const closed = new Set(av.days.filter((d) => !pb.hours[weekdayOf(d)]));
    return (
      <div {...wrap}><div className="app">
        <main className="pad">
          <StepBar href={`${base}?last=${svc.id}&day=${day}${trail}#services`} step={2} label="Time" />
          <h1>Pick a time</h1>
          <p className="mut">{svc.name} · {fmtDuration(svc.duration_min)} · {money(svc.price_cents)}</p>
          {sp.err && <p className="err" role="alert">{sp.err}</p>}
          <SlotPicker
            days={av.days}
            slots={av.slots}
            selected={day}
            closedDays={closed}
            picked={sp.was !== undefined && /^\d{1,4}$/.test(sp.was) ? Number(sp.was) : undefined}
            dayHref={(d) => `${base}?service=${svc.id}&day=${d}${trail}`}
            slotHref={(t) => `${base}?service=${svc.id}&day=${day}&time=${t}${trail}`}
          />
          <p className="mut sm mt24">These are live from {pro}&rsquo;s calendar.</p>
        </main>
      </div></div>
    );
  }

  // Step 3: details and confirm
  const pay = paymentPlan(b, svc, payee);
  const dep = pay.depositCents;
  const atShop = svc.pay_option === "shop";
  return (
    <div {...wrap}><div className="app">
      <main className="pad">
        <StepBar href={`${base}?service=${svc.id}&day=${day}&was=${time}${trail}`} step={3} label="Details" />
        <h1>Your details</h1>
        <p className="mut">{svc.name} · {fmtDay(day, { weekday: "long", month: "short", day: "numeric" })} at {fmtTime(time)}</p>
        {sp.err && <p className="err" role="alert">{sp.err}</p>}
        <form id="bookForm" action={bookAction}>
          <KeepDetails formId="bookForm" />
          <input type="hidden" name="handle" value={b.handle} />
          {base !== `/${b.handle}` && <input type="hidden" name="slug" value={staff.slug} />}
          <input type="hidden" name="service" value={svc.id} />
          <input type="hidden" name="day" value={day} />
          <input type="hidden" name="time" value={time} />
          {(sp.src === "ig" || sp.src === "fb") && <input type="hidden" name="src" value={sp.src} />}
          {sp.mc && /^\d{1,30}$/.test(sp.mc) && <input type="hidden" name="mc" value={sp.mc} />}
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="bCo">Company</label>
            <input id="bCo" name="company" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
          <label className="f" htmlFor="bN">Name</label>
          <input id="bN" name="name" autoComplete="name" required minLength={2} defaultValue={sp.name} placeholder="First and last name" />
          <label className="f" htmlFor="bP">Mobile number</label>
          <input id="bP" name="phone" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={sp.phone} placeholder="So you can be reached about your booking" />
          <label className="f" htmlFor="bE">Email (optional)</label>
          <input id="bE" name="email" type="email" autoComplete="email" defaultValue={sp.email} placeholder="For your confirmation" />
          <label className="f" htmlFor="bT">Anything {pro} should know? (optional)</label>
          <textarea id="bT" name="note" maxLength={500} defaultValue={sp.note} placeholder="Same as last time, bring a photo, etc." />
          <div className="card mt16">
            <div className="ledger">
              <span>{svc.name}</span><b>{money(svc.price_cents)}</b>
              {dep > 0 && (<><span>Deposit today</span><b>{money(dep)}</b><span className="mut">Due at your appointment</span><b className="mut">{money(svc.price_cents - dep)} + tip</b></>)}
              {!pay.mode && (<><span>Due today</span><b>$0</b><span className="mut">Pay at the shop</span><b className="mut">{money(svc.price_cents)} + tip</b></>)}
              <span>Booking fee</span><b>$0</b>
            </div>
          </div>
          <p className="sm mut mt16">{atShop ? servicePolicy : policy}</p>
          {st.goodToKnow.length > 0 && <ul className="sm mut bp-notes">{st.goodToKnow.map((n, i) => <li key={i}>{n}</li>)}</ul>}
          {!pay.mode && <p className="sm mt16">Nothing to pay now. You&rsquo;ll pay {pro} at your appointment.</p>}
          {pay.mode === "setup" && <p className="sm mt16">Next you&rsquo;ll save a card with Stripe to hold your spot. You won&rsquo;t be charged today. By saving a card, you authorize {pro} to charge it only for a no-show or late-cancel fee under the policy above.</p>}
          {pay.mode === "payment" && <p className="sm mt16">Next you&rsquo;ll pay the {money(dep)} deposit securely with Stripe. Your card is saved with Stripe so {pro} can charge a no-show or late-cancel fee under the policy above, if one applies.</p>}
          <label className="chk sm mt16">
            <input type="checkbox" name="sms_ok" value="1" />
            <span>
              Optional: text me about this and future appointments with {pro} (confirmations, reminders and changes) at this number. Msg frequency
              varies. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. Not required to book.
            </span>
          </label>
          <p className="sm mut mt16">
            By booking, you agree to {pro}&rsquo;s policy above and SideKick&rsquo;s <Link href="/terms">Terms</Link> and{" "}
            <Link href="/privacy">Privacy Policy</Link>.
          </p>
          <button className="btn block mt16">{pay.mode === "payment" ? `Pay ${money(dep)} deposit` : pay.mode === "setup" ? "Continue to save card" : "Confirm booking"}</button>
        </form>
      </main>
    </div></div>
  );
}
