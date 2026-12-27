import Link from "next/link";
import { savedList, type PickedProduct } from "@/lib/extras";
import type { Metadata } from "next";
import { loadTeam, requireBusiness } from "@/lib/data";
import { money } from "@/lib/money";
import { planHasDms } from "@/lib/manychat";
import { firstName } from "@/lib/text";
import { addDays, DAY_LONG, DAY_SHORT, fmtDay, fmtShortTime, fmtTime, fromHHMM, isDay, toHHMM, weekdayOf, weekStart, zonedParts, zonedToUtc } from "@/lib/time";
import { hoursMap, type Appointment, type HoursMap, type Service, type Staff, type TimeBlock, type WorkingHours } from "@/lib/types";
import { chargeNoShowAction, createAppointmentAction, createBlockAction, deleteBlockAction, moveAppointmentAction, setStatusAction } from "@/lib/actions/calendar";

export const metadata: Metadata = { title: "Calendar" };

type Search = { day?: string; view?: string; who?: string; for?: string; appt?: string; new?: string; block?: string; blk?: string; err?: string; msg?: string; name?: string; phone?: string };
type Row = Appointment & { clients: { name: string; phone: string } | null };

const DEPOSIT_LABEL: Record<string, string> = { pending: "pending", paid: "paid", refunded: "refunded", kept: "kept" };
const STATUS_LABEL: Record<string, string> = { pending: "Paying now", booked: "Booked", done: "Done", no_show: "No-show", cancelled: "Cancelled" };

export default async function Calendar({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, business: b, me, isOwner } = await requireBusiness();
  const tz = b.timezone;
  const now = new Date();
  const nowZ = zonedParts(now, tz);
  const today = nowZ.day;
  const day = isDay(sp.day) ? sp.day : today;
  const week = sp.view === "week";
  const days = week ? Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i)) : [day];
  const rangeStart = zonedToUtc(days[0], 0, tz);
  const rangeEnd = zonedToUtc(addDays(days[days.length - 1], 1), 0, tz);

  // Owners can look at any barber's calendar, or everyone side by side (day view).
  const team: Staff[] = isOwner ? await loadTeam(supabase, b.id) : [me];
  const multi = team.length > 1;
  const picked = team.find((t) => t.id === sp.who);
  const everyone = multi && !week && !picked && sp.who !== me.id;
  const who = everyone ? "all" : (picked ?? me).id;
  const shown = everyone ? team : [picked ?? me];
  const shownIds = shown.map((t) => t.id);

  const [{ data: svcRows }, { data: hourRows }, { data: apptRows }, { data: blockRows }] = await Promise.all([
    supabase.from("services").select("*").in("staff_id", shownIds).eq("active", true).order("sort"),
    supabase.from("working_hours").select("*").in("staff_id", shownIds),
    supabase
      .from("appointments")
      .select("*, clients(name, phone)")
      .eq("business_id", b.id)
      .in("staff_id", shownIds)
      .neq("status", "cancelled")
      .lt("starts_at", rangeEnd.toISOString())
      .gt("ends_at", rangeStart.toISOString())
      .order("starts_at"),
    supabase.from("time_blocks").select("*").eq("business_id", b.id).in("staff_id", shownIds).lt("starts_at", rangeEnd.toISOString()).gt("ends_at", rangeStart.toISOString()),
  ]);
  const services = (svcRows ?? []) as Service[];
  const hoursBy = new Map<string, HoursMap>(shown.map((t) => [t.id, hoursMap(((hourRows ?? []) as WorkingHours[]).filter((h) => h.staff_id === t.id))]));
  const nameOf = (id: string) => firstName(team.find((t) => t.id === id)?.name ?? "");
  const nowMs = now.getTime();
  // Hide checkouts that were started but never finished.
  const appts = ((apptRows ?? []) as Row[]).filter((a) => a.status !== "pending" || (a.hold_expires_at && Date.parse(a.hold_expires_at) > nowMs));
  const blocks = (blockRows ?? []) as TimeBlock[];
  // One column per day (one barber), or one column per barber (one day).
  const cols = everyone ? shown.map((t) => ({ key: t.id, day, staff: t })) : days.map((d) => ({ key: d, day: d, staff: shown[0] }));

  // Local position of each appointment and block.
  const place = (iso: string) => zonedParts(new Date(iso), tz);
  const placed = appts.map((a) => {
    const s = place(a.starts_at);
    const dur = Math.round((Date.parse(a.ends_at) - Date.parse(a.starts_at)) / 60e3);
    const buf = Math.round((Date.parse(a.blocked_until) - Date.parse(a.ends_at)) / 60e3);
    return { a, day: s.day, start: s.minutes, dur, buf };
  });
  const placedBlocks = blocks.map((k) => {
    const s = place(k.starts_at);
    const mins = Math.round((Date.parse(k.ends_at) - Date.parse(k.starts_at)) / 60e3);
    return { k, day: s.day, start: s.minutes, end: Math.min(1440, s.minutes + mins) };
  });

  // Visible hours: the widest working day, stretched to fit anything booked outside it.
  let r0 = 1440, r1 = 0;
  for (const hm of hoursBy.values()) for (const d of [0, 1, 2, 3, 4, 5, 6]) { const h = hm[d]; if (h) { r0 = Math.min(r0, h.open); r1 = Math.max(r1, h.close); } }
  if (r0 >= r1) { r0 = 540; r1 = 1080; }
  for (const p of placed) { r0 = Math.min(r0, p.start); r1 = Math.max(r1, p.start + p.dur); }
  r0 = Math.floor(r0 / 60) * 60;
  r1 = Math.min(1440, Math.ceil(r1 / 60) * 60);
  const compact = week || cols.length > 1;
  const px = week ? 0.8 : 1.3;
  const H = (r1 - r0) * px;

  const live = placed.filter((p) => p.a.status !== "cancelled");
  const onBooks = live.reduce((s, p) => s + (p.a.status === "no_show" ? p.a.fee_cents : p.a.price_cents + p.a.tip_cents), 0);
  const nBooked = live.filter((p) => p.a.status !== "no_show").length;

  const q = (extra: Record<string, string> = {}) => {
    const p = new URLSearchParams();
    if (day !== today) p.set("day", day);
    if (week) p.set("view", "week");
    if (multi) p.set("who", who);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `/app${p.size ? "?" + p : ""}`;
  };
  const nav = (d: string, wk: boolean, w = who) => `/app?day=${d}${wk ? "&view=week" : ""}${multi ? `&who=${w}` : ""}`;
  const moveBy = week ? 7 : 1;
  const title = week
    ? `${fmtDay(days[0], { month: "short", day: "numeric" })} to ${fmtDay(days[6], { month: "short", day: "numeric" })}`
    : `${day === today ? "Today" : DAY_LONG[weekdayOf(day)]}, ${fmtDay(day, { month: "short", day: "numeric" })}`;

  const sel = sp.appt ? placed.find((p) => p.a.id === sp.appt) : undefined;
  const selBlock = sp.blk ? placedBlocks.find((p) => p.k.id === sp.blk) : undefined;
  const hidden = (
    <>
      <input type="hidden" name="return_day" value={day} />
      <input type="hidden" name="return_view" value={week ? "week" : "day"} />
      {multi && <input type="hidden" name="return_who" value={who} />}
    </>
  );

  // Many barbers side by side: keep columns readable and scroll sideways.
  const colTemplate = `repeat(${cols.length}, minmax(${cols.length > 4 ? "112px" : "0"}, 1fr))`;
  const colnamesPad = everyone ? 26 : 0;

  // Who a new booking or block is for: the column tapped, else the calendar shown, else you.
  const newFor = team.find((t) => t.id === sp.for) ?? (everyone ? me : shown[0]);

  // An empty time on your own calendar that hasn't passed: offer to fill it (plans with the gap filler).
  const canFill = !!sp.new && newFor.id === me.id && day >= today && !(day === today && fromHHMM(sp.new) <= nowZ.minutes) && planHasDms(b.plan);

  const hourLines: number[] = [];
  for (let m = r0; m <= r1; m += 60) hourLines.push(m);

  return (
    <>
      <div className="calhead">
        <div className="row">
          <h1 className="ct sp">{title}</h1>
          <Link className="btn sm" href={q({ new: toHHMM(Math.max(r0, 540)) })}>+ New</Link>
        </div>
        <div className="row mt8">
          <div className="navrow">
            <Link className="ib" href={nav(addDays(day, -moveBy), week)} aria-label="Previous">‹</Link>
            <Link className="btn ghost sm" href={nav(today, week)}>Today</Link>
            <Link className="ib" href={nav(addDays(day, moveBy), week)} aria-label="Next">›</Link>
          </div>
          <span className="sp" />
          <div className="seg">
            <Link href={nav(day, false)} className={week ? "" : "on"}>Day</Link>
            <Link href={nav(day, true, everyone ? me.id : who)} className={week ? "on" : ""}>Week</Link>
          </div>
        </div>
        {multi && (
          <div className="chips team-chips" role="tablist" aria-label="Whose calendar">
            <Link href={nav(day, false, "all")} className={`chip${everyone ? " on" : ""}`}>Everyone</Link>
            {team.map((t) => (
              <Link key={t.id} href={nav(day, week, t.id)} className={`chip${!everyone && who === t.id ? " on" : ""}`}>{t.id === me.id ? "You" : firstName(t.name)}</Link>
            ))}
          </div>
        )}
        <div className="stats">
          <span><b>{nBooked}</b> appointment{nBooked === 1 ? "" : "s"}</span>
          <span><b>{money(onBooks)}</b> on the books</span>
          <Link href={q({ block: "1" })} className="mut">Block time</Link>
        </div>
        {week && (
          <div className="wkdays">
            <span />
            {days.map((d) => (
              <Link key={d} href={nav(d, false)} className={d === today ? "tdy" : ""} style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: 12, color: "var(--mut)", textDecoration: "none" }}>
                {DAY_SHORT[weekdayOf(d)]}<b>{Number(d.slice(8))}</b>
              </Link>
            ))}
          </div>
        )}
      </div>

      {sp.err && !sel && !sp.new && !sp.block && <p className="err" style={{ margin: "12px 16px" }} role="alert">{sp.err}</p>}

      <div className={`grid${compact ? " wk" : ""}${cols.length > 4 ? " many" : ""}`}>
        <div className="times" style={{ height: H + colnamesPad }}>
          {hourLines.slice(1, -1).map((m) => <span key={m} style={{ top: (m - r0) * px + colnamesPad }}>{fmtShortTime(m)}</span>)}
        </div>
        <div className="colwrap">
        {everyone && (
          <div className="colnames" style={{ gridTemplateColumns: colTemplate }}>
            {cols.map((c) => <span key={c.key}>{c.staff.id === me.id ? "You" : firstName(c.staff.name)}</span>)}
          </div>
        )}
        <div className="cols" style={{ gridTemplateColumns: colTemplate }}>
          {cols.map(({ key, day: d, staff: st }) => {
            const h = hoursBy.get(st.id)?.[weekdayOf(d)] ?? null;
            const cells: number[] = [];
            if (h) for (let m = Math.max(r0, h.open); m < Math.min(r1, h.close); m += 30) cells.push(m);
            return (
              <div className="col" key={key} style={{ height: H }}>
                {hourLines.map((m) => <div key={m} className="hl" style={{ top: (m - r0) * px }} />)}
                {!h && (<><div className="off" style={{ top: 0, height: H }} />{!week && <div className="closed">Closed</div>}</>)}
                {h && h.open > r0 && <div className="off" style={{ top: 0, height: (h.open - r0) * px }} />}
                {h && h.close < r1 && <div className="off" style={{ top: (h.close - r0) * px, height: (r1 - h.close) * px }} />}
                {cells.map((m) => (
                  <Link key={m} className="cell" href={`${nav(d, week)}&new=${toHHMM(m)}&for=${st.id}`} style={{ top: (m - r0) * px, height: 30 * px }} aria-label={`Book ${fmtTime(m)}, ${fmtDay(d)}`} />
                ))}
                {placedBlocks.filter((p) => p.day === d && p.k.staff_id === st.id).map((p) => (
                  <Link key={p.k.id} className="blk" href={q({ blk: p.k.id })} style={{ top: (p.start - r0) * px, height: Math.max(14, (p.end - p.start) * px - 2) }}>{p.k.label}</Link>
                ))}
                {live.filter((p) => p.day === d && p.a.staff_id === st.id).map((p) => {
                  const hh = p.dur * px - 2;
                  const name = p.a.clients?.name ?? "Client";
                  return (
                    <div key={p.a.id}>
                      {p.buf > 0 && <div className="buf" style={{ top: (p.start + p.dur - r0) * px, height: p.buf * px }} />}
                      <Link className={`ap ${p.a.status === "no_show" ? "noshow" : p.a.status === "pending" ? "new" : p.a.status}`} href={q({ appt: p.a.id })} style={{ top: (p.start - r0) * px, height: hh }}>
                        <b>{compact ? fmtTime(p.start).replace(/ (AM|PM)/, "") : fmtTime(p.start)}</b> {compact ? firstName(name) : name}
                        {!compact && hh > 36 && (
                          <div className="mut">{p.a.service_name} · {money(p.a.price_cents)}{p.a.status === "no_show" ? " · no-show" : p.a.status === "pending" ? " · paying now" : p.a.deposit_status === "paid" ? " · deposit paid" : p.a.source === "online" ? " · online" : p.a.source === "instagram" ? " · from IG DM" : p.a.source === "facebook" ? " · from FB DM" : ""}</div>
                        )}
                      </Link>
                    </div>
                  );
                })}
                {d === today && nowZ.minutes > r0 && nowZ.minutes < r1 && <div className="now" style={{ top: (nowZ.minutes - r0) * px }} />}
              </div>
            );
          })}
        </div>
        </div>
      </div>
      <p className="hint">Tap any empty time to book someone. Tap a booking to check it out, mark a no-show or move it.</p>

      {sel && (
        <Sheet close={q()} title={sel.a.clients?.name ?? "Client"}>
          <p className="mut" style={{ marginTop: -6 }}>
            {multi ? `With ${sel.a.staff_id === me.id ? "you" : nameOf(sel.a.staff_id)} · ` : ""}{sel.a.service_name} · {fmtDay(sel.day, { weekday: "long", month: "short", day: "numeric" })} at {fmtTime(sel.start)}
          </p>
          <div className="kv">
            <span>Status</span><b>{STATUS_LABEL[sel.a.status]}</b>
            <span>Price</span><b>{money(sel.a.price_cents)}</b>
            {sel.a.tip_cents > 0 && (<><span>Tip</span><b>{money(sel.a.tip_cents)}</b></>)}
            {sel.a.deposit_status !== "none" && (<><span>Deposit</span><b>{money(sel.a.deposit_cents)} {DEPOSIT_LABEL[sel.a.deposit_status]}</b></>)}
            {sel.a.card_saved && (<><span>Card</span><b>Saved</b></>)}
            {sel.a.fee_cents > 0 && (<><span>Fee kept</span><b style={{ color: "var(--mint)" }}>{money(sel.a.fee_cents)}</b></>)}
            <span>Phone</span><b>{sel.a.clients?.phone ? <a href={`tel:${sel.a.clients.phone}`}>{sel.a.clients.phone}</a> : "None"}</b>
            <span>Booked</span><b>{sel.a.source === "pro" ? "By you" : sel.a.source === "online" ? "Online" : sel.a.source === "instagram" ? "From an Instagram DM" : "From a Facebook DM"}</b>
          </div>
          {sel.a.client_note && <div className="note">{sel.a.client_note}</div>}
          {savedList<PickedProduct>(sel.a.products).length > 0 && (
            <div className="note">Have ready (client pays at the visit): {savedList<PickedProduct>(sel.a.products).map((p) => `${p.name} ${money(p.price_cents)}`).join(", ")}</div>
          )}
          {sp.err && <p className="err" role="alert">{sp.err}</p>}
          {sp.msg && <p className="good" role="status">{sp.msg}</p>}
          {sel.a.status === "pending" ? (
            <p className="mut">This client is paying their deposit right now. The time is held for them for a few minutes.</p>
          ) : sel.a.status === "booked" ? (
            <div className="acts">
              <form action={setStatusAction} className="formrow">
                {hidden}
                <input type="hidden" name="id" value={sel.a.id} />
                <input type="hidden" name="status" value="done" />
                <input name="tip" type="number" inputMode="decimal" min={0} step="0.01" placeholder="Tip $ (optional)" aria-label="Tip in dollars" />
                <button className="btn" style={{ background: "var(--mint)", color: "var(--accInk)" }}>Mark done</button>
              </form>
              <form action={moveAppointmentAction} className="formrow3">
                {hidden}
                <input type="hidden" name="id" value={sel.a.id} />
                <input name="day" type="date" defaultValue={sel.day} aria-label="New date" required />
                <input name="time" type="time" step={900} defaultValue={toHHMM(sel.start)} aria-label="New time" required />
                <button className="btn ghost">Move</button>
              </form>
              <div className="g2">
                <form action={setStatusAction}>
                  {hidden}
                  <input type="hidden" name="id" value={sel.a.id} />
                  <input type="hidden" name="status" value="no_show" />
                  <button className="btn warn block">No-show</button>
                </form>
                <form action={setStatusAction}>
                  {hidden}
                  <input type="hidden" name="id" value={sel.a.id} />
                  <input type="hidden" name="status" value="cancelled" />
                  <button className="btn warn block">Cancel it</button>
                </form>
              </div>
              <Link className="btn ghost block" href={`/app/clients/${sel.a.client_id}`} style={{ justifyContent: "center" }}>Client profile</Link>
            </div>
          ) : (
            <div className="acts">
              {sel.a.status === "no_show" && sel.a.card_saved && (sel.a.no_show_charge_status === "none" || sel.a.no_show_charge_status === "failed") && (
                <form action={chargeNoShowAction}>
                  {hidden}
                  <input type="hidden" name="id" value={sel.a.id} />
                  <button className="btn block">Charge no-show fee</button>
                </form>
              )}
              <form action={setStatusAction}>
                {hidden}
                <input type="hidden" name="id" value={sel.a.id} />
                <input type="hidden" name="status" value="booked" />
                <button className="btn ghost block">Undo: set back to booked</button>
              </form>
              <Link className="btn ghost block" href={`/app/clients/${sel.a.client_id}`} style={{ justifyContent: "center" }}>Client profile</Link>
            </div>
          )}
        </Sheet>
      )}

      {selBlock && (
        <Sheet close={q()} title={selBlock.k.label}>
          <p className="mut">{fmtDay(selBlock.day, { weekday: "long", month: "short", day: "numeric" })}, {fmtTime(selBlock.start)} to {fmtTime(selBlock.end)}</p>
          <form action={deleteBlockAction} className="acts">
            {hidden}
            <input type="hidden" name="id" value={selBlock.k.id} />
            <button className="btn warn block">Remove this block</button>
          </form>
        </Sheet>
      )}

      {sp.new && (
        <Sheet close={q()} title={multi && newFor.id !== me.id ? `New booking with ${firstName(newFor.name)}` : "New booking"}>
          {sp.err && <p className="err" role="alert">{sp.err}</p>}
          <form action={createAppointmentAction}>
            {hidden}
            <input type="hidden" name="staff" value={newFor.id} />
            <label className="f" htmlFor="n-name">Client name</label>
            <input id="n-name" name="name" required autoComplete="off" defaultValue={sp.name} />
            <label className="f" htmlFor="n-phone">Mobile number</label>
            <input id="n-phone" name="phone" type="tel" inputMode="tel" defaultValue={sp.phone} placeholder="Matches an existing client if they've booked before" />
            <label className="f" htmlFor="n-svc">Service</label>
            <select id="n-svc" name="service" required>
              {services.filter((s) => s.staff_id === newFor.id).map((s) => <option key={s.id} value={s.id}>{s.name} · {money(s.price_cents)}</option>)}
            </select>
            <div className="g2">
              <div><label className="f" htmlFor="n-day">Date</label><input id="n-day" name="day" type="date" defaultValue={day} required /></div>
              <div><label className="f" htmlFor="n-time">Time</label><input id="n-time" name="time" type="time" step={900} defaultValue={/^\d\d:\d\d$/.test(sp.new) ? sp.new : "09:00"} required /></div>
            </div>
            <button className="btn block mt16">Book it</button>
          </form>
          <Link className="btn ghost block mt8" href={q({ block: "1", for: newFor.id })} style={{ justifyContent: "center" }}>Block this time off instead</Link>
          {canFill && <Link className="btn ghost block center mt8" href={`/app/grow/gaps?day=${day}&t=${fromHHMM(sp.new)}`}>Text clients to fill this spot</Link>}
        </Sheet>
      )}

      {sp.block && (
        <Sheet close={q()} title={multi && newFor.id !== me.id ? `Block time off for ${firstName(newFor.name)}` : "Block time off"}>
          {sp.err && <p className="err" role="alert">{sp.err}</p>}
          <form action={createBlockAction}>
            {hidden}
            <input type="hidden" name="staff" value={newFor.id} />
            <label className="f" htmlFor="b-label">Label</label>
            <input id="b-label" name="label" placeholder="Lunch" />
            <label className="f" htmlFor="b-day">Date</label>
            <input id="b-day" name="day" type="date" defaultValue={day} required />
            <div className="g2">
              <div><label className="f" htmlFor="b-from">From</label><input id="b-from" name="from" type="time" step={900} defaultValue="13:00" required /></div>
              <div><label className="f" htmlFor="b-to">To</label><input id="b-to" name="to" type="time" step={900} defaultValue="14:00" required /></div>
            </div>
            <button className="btn block mt16">Block it</button>
          </form>
        </Sheet>
      )}
    </>
  );
}

function Sheet({ close, title, children }: { close: string; title: string; children: React.ReactNode }) {
  return (
    <div className="scrim" role="dialog" aria-modal="true" aria-label={title}>
      <Link href={close} scroll={false} aria-label="Close" style={{ position: "absolute", inset: 0 }} />
      <div className="sheet">
        <div className="grab" />
        <Link className="x" href={close} scroll={false} aria-label="Close">×</Link>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
