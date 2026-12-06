/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import Image from "next/image";
import { availability, bookingPath, type PublicBusiness } from "@/lib/booking";
import { payeeFor, paymentPlan } from "@/lib/payments";
import { bookAction } from "@/lib/actions/book";
import { SlotPicker } from "@/components/SlotPicker";
import { money } from "@/lib/money";
import { canTakePayments } from "@/lib/stripe";
import { firstName, initials } from "@/lib/text";
import { fmtDay, fmtDuration, fmtTime, isDay, weekdayOf } from "@/lib/time";
import { policyText } from "@/lib/types";
import { photoUrl } from "@/lib/photos";
import { canTakeBookings } from "@/lib/access";
import { BookingPaused } from "@/components/BookingPaused";

export type BookingSearch = {
  service?: string; day?: string; time?: string; err?: string; name?: string; phone?: string; email?: string; note?: string;
  /** Set by DM links: where the client came from (ig or fb), and their ManyChat contact id. */
  src?: string; mc?: string;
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
  const photos = pb.photos ?? [];
  // Only promise deposits once the pro can actually take card payments.
  const policy = policyText(canTakePayments(payee) ? b : { ...b, deposit_value: 0 });
  // Pay-at-the-shop services: no deposit and no card, so no fee to promise either.
  const servicePolicy = policyText({ ...b, deposit_value: 0, no_show_pct: 0 });
  const pro = firstName(staff.name);
  const svc = services.find((s) => s.id === sp.service);
  const base = bookingPath(pb);
  const trail = dmTrail(sp);
  const avatar = staff.role === "owner" ? staff.avatar_path ?? b.avatar_path : staff.avatar_path;

  // Step 1: pick a service
  if (!svc) {
    return (
      <div className="app">
        <section className="hero">
          {pb.team.length > 1 && <Link className="back" href={`/${b.handle}${trail.replace(/^&/, "?")}`}>‹ Everyone</Link>}
          {avatar ? (
            <img className="avatar-img" src={photoUrl(avatar)} alt={staff.name} width={72} height={72} />
          ) : (
            <div className="av">{initials(staff.name)}</div>
          )}
          <h1>{b.business_name}</h1>
          <p>with {staff.name}{b.city ? ` · ${b.city}` : ""}</p>
        </section>
        <section className="pad">
          <h2>Services</h2>
          {services.length ? (
            <div className="list">
              {services.map((s) => {
                const plan = paymentPlan(b, s, payee);
                const note = plan.depositCents ? ` · ${money(plan.depositCents)} deposit` : s.pay_option === "shop" ? " · Pay at the shop" : "";
                return (
                  <Link key={s.id} className="svc" href={`${base}?service=${s.id}${trail}`}>
                    <span><b>{s.name}</b><span className="mut sm">{fmtDuration(s.duration_min)}{note}</span></span>
                    <span className="pr">{money(s.price_cents)}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="mut">No services listed yet.</p>
          )}
          {photos.length > 0 && (
            <>
              <h2 className="mt24">{pro}&rsquo;s work</h2>
              <div className="gallery">
                {photos.map((p) => {
                  const look = services.find((s) => s.id === p.service_id);
                  return (
                    <figure key={p.id}>
                      <img src={photoUrl(p.path)} alt={p.caption || `Work by ${staff.name}`} loading="lazy" />
                      {look && <Link className="look" href={`${base}?service=${look.id}${trail}`}>Book this look</Link>}
                      {p.caption && <figcaption>{p.caption}</figcaption>}
                    </figure>
                  );
                })}
              </div>
            </>
          )}
          <div className="card mt16"><b>Booking policy</b><p className="sm mut">{policy}</p></div>
          {b.phone && <p className="mut sm mt16">Questions? Call or text <a href={`tel:${b.phone}`}>{b.phone}</a>.</p>}
          <div className="foot"><Image src="/brand/icon-192.png" alt="SideKick" width={44} height={44} /></div>
          <p className="foot mut" style={{ marginTop: 0 }}>Booked with SideKick. No account needed and no booking fee. The price you see is the price you pay {pro}.</p>
          <p className="foot mut sm legal-links" style={{ marginTop: 0 }}><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link></p>
        </section>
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
      <div className="app">
        <main className="pad">
          <Link className="back" href={`${base}${trail.replace(/^&/, "?")}`}>‹ Back</Link>
          <h1>Pick a time</h1>
          <p className="mut">{svc.name} · {fmtDuration(svc.duration_min)} · {money(svc.price_cents)}</p>
          {sp.err && <p className="err" role="alert">{sp.err}</p>}
          <SlotPicker
            days={av.days}
            slots={av.slots}
            selected={day}
            closedDays={closed}
            dayHref={(d) => `${base}?service=${svc.id}&day=${d}${trail}`}
            slotHref={(t) => `${base}?service=${svc.id}&day=${day}&time=${t}${trail}`}
          />
          <p className="mut sm mt24">These are live from {pro}&rsquo;s calendar.</p>
        </main>
      </div>
    );
  }

  // Step 3: details and confirm
  const pay = paymentPlan(b, svc, payee);
  const dep = pay.depositCents;
  const atShop = svc.pay_option === "shop";
  return (
    <div className="app">
      <main className="pad">
        <Link className="back" href={`${base}?service=${svc.id}&day=${day}${trail}`}>‹ Back</Link>
        <h1>Your details</h1>
        <p className="mut">{svc.name} · {fmtDay(day, { weekday: "long", month: "short", day: "numeric" })} at {fmtTime(time)}</p>
        {sp.err && <p className="err" role="alert">{sp.err}</p>}
        <form action={bookAction}>
          <input type="hidden" name="handle" value={b.handle} />
          {base !== `/${b.handle}` && <input type="hidden" name="slug" value={staff.slug} />}
          <input type="hidden" name="service" value={svc.id} />
          <input type="hidden" name="day" value={day} />
          <input type="hidden" name="time" value={time} />
          {(sp.src === "ig" || sp.src === "fb") && <input type="hidden" name="src" value={sp.src} />}
          {sp.mc && /^\d{1,30}$/.test(sp.mc) && <input type="hidden" name="mc" value={sp.mc} />}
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
    </div>
  );
}
