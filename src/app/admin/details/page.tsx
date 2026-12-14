import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { loadAdminData, loadSupportMessages, requireAdmin, type SupportRow } from "@/lib/admin";
import { AdminSupport, type SupportItem } from "@/components/AdminSupport";
import { SUPPORT_INSTAGRAM, SUPPORT_INSTAGRAM_URL, topicLabel } from "@/lib/support";
import { countSince, summarizePlans, weeklyCounts } from "@/lib/admin-stats";
import { money } from "@/lib/money";
import { PLANS } from "@/lib/plans";
import { AdminLeads, type LeadRow } from "@/components/AdminLeads";
import { dayLabel, founderDeadline, founderOfferShort, founderStage, FOUNDING_SPOTS, spotNumber } from "@/lib/founders";
import { PAID_STATUSES } from "@/lib/access";
import { founderStatusReady, loadFounderRows, type FounderRow } from "@/lib/founders-server";

export const metadata: Metadata = { title: "Owner dashboard: all details", robots: { index: false, follow: false } };

// Dates show in the owner's time zone. Set ADMIN_TIMEZONE in Vercel to change it.
const TZ = process.env.ADMIN_TIMEZONE || "America/Phoenix";
const DAY = 86400e3;

function fmtDate(t: number, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return new Date(t).toLocaleDateString("en-US", { timeZone: TZ, ...opts });
}

function ago(t: number, now: number) {
  const d = Math.floor((now - t) / DAY);
  if (d <= 0) {
    const h = Math.floor((now - t) / 3600e3);
    return h <= 0 ? "just now" : `${h}h ago`;
  }
  if (d === 1) return "yesterday";
  if (d < 30) return `${d} days ago`;
  return fmtDate(t, { month: "short", day: "numeric", year: "numeric" });
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

const STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: "Paying", cls: "a" },
  trialing: { label: "Trial", cls: "" },
  past_due: { label: "Payment failed", cls: "d" },
  unpaid: { label: "Unpaid", cls: "d" },
  canceled: { label: "Cancelled", cls: "" },
  incomplete: { label: "Checkout not finished", cls: "" },
  incomplete_expired: { label: "Checkout expired", cls: "" },
  paused: { label: "Paused", cls: "" },
};

function Bars({ data, label }: { data: { start: number; count: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="mbars wk8" aria-label={label}>
      {data.map((d) => (
        <div key={d.start} className="mbar">
          <span className="v">{d.count || ""}</span>
          <span className="b" style={{ height: `${Math.round((d.count / max) * 100)}%` }} />
          <span className="d">{fmtDate(d.start + DAY)}</span>
        </div>
      ))}
    </div>
  );
}

export default async function AdminPage() {
  await requireAdmin();
  let data: Awaited<ReturnType<typeof loadAdminData>>;
  try {
    data = await loadAdminData();
  } catch (e) {
    return (
      <div className="admin pad">
        <h1>Owner dashboard</h1>
        <div className="card mt16">
          <b>Couldn&rsquo;t load the numbers.</b>
          <p className="mut sm">{e instanceof Error ? e.message : String(e)}</p>
          <p className="sm">Check that SUPABASE_SECRET_KEY in Vercel is the Supabase secret key (starts with sb_secret_), then refresh.</p>
        </div>
      </div>
    );
  }
  const { now, users, businesses, appts, staff, subs, source, stripeError, testMode } = data;
  let founderRows: FounderRow[] = [];
  let foundersError: string | null = null;
  let statusReady = true;
  try {
    founderRows = await loadFounderRows();
    statusReady = await founderStatusReady();
  } catch (e) {
    foundersError = e instanceof Error ? e.message : String(e);
  }
  let supportRows: SupportRow[] = [];
  let supportError: string | null = null;
  try {
    supportRows = await loadSupportMessages();
  } catch (e) {
    supportError = e instanceof Error ? e.message : String(e);
  }
  const support: SupportItem[] = supportRows.map((m) => ({
    id: m.id,
    from: m.name || "A pro",
    business: m.business_name || "Unknown business",
    handle: m.handle,
    email: m.email,
    topic: topicLabel(m.topic),
    message: m.message,
    status: m.status,
    when: ago(Date.parse(m.created_at), now),
  }));
  const openSupport = support.filter((m) => m.status === "open").length;
  const plans = summarizePlans(subs, now);

  // Signups and the path from sign-up to paying.
  // Barbers who joined someone's shop aren't separate signups.
  const barberIds = new Set(staff.filter((s) => s.role === "barber" && s.user_id).map((s) => s.user_id));
  const shopUsers = users.filter((u) => !barberIds.has(u.id));
  const finished = businesses.filter((b) => b.onboarded_at);
  const booked = new Set(appts.map((a) => a.business_id));
  const finishedWithBooking = finished.filter((b) => booked.has(b.id)).length;

  // Bookings and deposits across every shop.
  const real = appts.filter((a) => a.status !== "cancelled");
  const bookingTimes = real.map((a) => Date.parse(a.created_at));
  const online = real.filter((a) => a.source !== "pro").length;
  const depositCents = appts.filter((a) => a.deposit_status === "paid" || a.deposit_status === "kept").reduce((t, a) => t + a.deposit_cents, 0);
  const depositCount = appts.filter((a) => a.deposit_status === "paid" || a.deposit_status === "kept").length;
  const noShows = appts.filter((a) => a.status === "no_show").length;

  // Per shop.
  const emailOf = new Map(users.map((u) => [u.id, u.email]));
  const perShop = new Map<string, { n: number; last: number }>();
  for (const a of appts) {
    const t = Date.parse(a.created_at);
    const cur = perShop.get(a.business_id) ?? { n: 0, last: 0 };
    if (a.status !== "cancelled") cur.n++;
    cur.last = Math.max(cur.last, t);
    perShop.set(a.business_id, cur);
  }
  const team = new Map<string, number>();
  for (const s of staff) if (s.active) team.set(s.business_id, (team.get(s.business_id) ?? 0) + 1);
  const latestSub = new Map<string, (typeof subs)[number]>();
  for (const s of subs) if (!latestSub.has(s.businessId) || s.created > latestSub.get(s.businessId)!.created) latestSub.set(s.businessId, s);

  // Founders and leads: every signup, founders first in the order they claimed.
  const planLabel = (b: (typeof businesses)[number]) => {
    const sub = latestSub.get(b.id);
    const st = STATUS[sub?.status ?? b.subscription_status];
    if (!st) return "No plan yet";
    const name = PLANS.find((p) => p.id === (sub?.plan ?? b.plan))?.name ?? b.plan;
    return `${name} (${st.label}${sub?.cancelling ? ", cancelling" : ""})`;
  };
  const founderOf = new Map(founderRows.map((f) => [f.business_id, f]));
  const founderTimes = founderRows.filter((f) => f.kind === "founder").map((f) => f.claimed_at);
  const shopOf = new Map(businesses.map((b) => [b.owner_id, b]));
  const fullDate = (t: number) => fmtDate(t, { month: "short", day: "numeric", year: "numeric" });
  const order = new Map<string, number>();
  const leads: LeadRow[] = shopUsers.map((u) => {
    const b = shopOf.get(u.id);
    const f = b ? founderOf.get(b.id) : undefined;
    const claimedAt = f ? Date.parse(f.claimed_at) : 0;
    // Founders by claim, then the early list, then released spots, then everyone else newest first.
    order.set(u.id, f ? (f.kind === "founder" ? 0 : f.kind === "waitlist" ? 1e15 : 2e15) + claimedAt : 3e15 - u.created);
    const sub = b ? latestSub.get(b.id) : undefined;
    const subscribed = b ? PAID_STATUSES.includes(sub?.status ?? b.subscription_status) : false;
    return {
      id: u.id,
      business: b?.business_name ?? "Setup not started",
      handle: b?.onboarded_at ? b.handle : null,
      name: b?.pro_name ?? "",
      email: u.email,
      phone: b?.phone ?? "",
      joined: fullDate(u.created),
      founder: f?.kind ?? null,
      spot: f?.kind === "founder" ? spotNumber(f.claimed_at, founderTimes) : null,
      claimed: f ? fullDate(claimedAt) : "",
      plan: b ? planLabel(b) : "No plan yet",
      businessId: b?.id ?? null,
      stage: f ? founderStage(f, subscribed, now) : null,
      deadline: f?.kind === "founder" ? dayLabel(founderDeadline(f.claimed_at)) : "",
      movedUp: Boolean(f?.promoted_at),
      codeSent: Boolean(f?.code_sent_at),
    };
  });
  leads.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const foundersTaken = founderTimes.length;
  const earlyList = founderRows.filter((f) => f.kind === "waitlist").length;

  return (
    <div className="admin">
      <header className="top admin-top">
        <Logo href="/app" />
        <span className="sp" />
        <Link className="btn ghost sm" href="/admin">← <span className="admin-wide">Command center</span><span className="admin-narrow">Back</span></Link>
        <a className="btn ghost sm admin-ig" href={SUPPORT_INSTAGRAM_URL} target="_blank" rel="noreferrer">@{SUPPORT_INSTAGRAM}</a>
      </header>
      <main className="pad">
        <div className="row">
          <h1>All the details</h1>
          {source === "stripe" && testMode && <span className="pill">Stripe test mode</span>}
        </div>
        <p className="mut sm" style={{ margin: "6px 0 0" }}>
          Updated {new Date(now).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. Refresh the page for the latest numbers. Only you can see this page.
        </p>
        {stripeError && <div className="card mt8 sm">Stripe didn&rsquo;t answer ({stripeError}), so plan numbers below come from the database.</div>}

        <div className="mstats k4 mt16">
          <div className="card"><div className="mut sm">Monthly revenue (MRR)</div><b className="mint">{money(plans.mrrCents)}</b><div className="mut sm">{money(plans.mrrCents * 12)} a year</div></div>
          <div className="card"><div className="mut sm">Paying members</div><b>{plans.payingCount}</b><div className="mut sm">+{plans.newPaid7d} this week</div></div>
          <div className="card"><div className="mut sm">Signups</div><b>{shopUsers.length}</b><div className="mut sm">+{countSince(shopUsers.map((u) => u.created), now, 7)} this week</div></div>
          <div className="card"><div className="mut sm">Bookings, all shops</div><b>{real.length}</b><div className="mut sm">+{countSince(bookingTimes, now, 7)} this week</div></div>
        </div>

        <h2 className="mt24" id="support">Support inbox{openSupport ? ` (${openSupport} open)` : ""}</h2>
        {supportError ? (
          <div className="card sm">The support inbox isn&rsquo;t set up yet. Run supabase-update-10-support.sql in Supabase, then refresh. ({supportError})</div>
        ) : (
          <>
            <p className="mut sm" style={{ margin: "0 0 8px" }}>
              Messages pros send from Help &amp; support in the app. Tap their email to reply. Instagram DMs go to <a href={SUPPORT_INSTAGRAM_URL} target="_blank" rel="noreferrer">@{SUPPORT_INSTAGRAM}</a>.
            </p>
            <AdminSupport items={support} />
          </>
        )}

        <div className="cols mt24">
          <section>
            <h2>Members by plan</h2>
            <div className="card">
              <table className="cmp adm">
                <thead><tr><th>Plan</th><th>Paying</th><th>MRR</th></tr></thead>
                <tbody>
                  {plans.byPlan.map((p) => (
                    <tr key={p.id}><td>{p.name}</td><td>{p.count}</td><td>{money(p.mrrCents)}</td></tr>
                  ))}
                  <tr><td><b>Total</b></td><td><b>{plans.payingCount}</b></td><td><b>{money(plans.mrrCents)}</b></td></tr>
                </tbody>
              </table>
            </div>
            <div className="card mt8">
              <div className="kv"><span>New paying, last 30 days</span><b>{plans.newPaid30d}</b></div>
              <div className="kv"><span>Cancelled, last 30 days</span><b>{source === "stripe" ? plans.cancelled30d : "–"}</b></div>
              <div className="kv"><span>Set to cancel at period end</span><b>{source === "stripe" ? plans.cancelling : "–"}</b></div>
              <div className="kv"><span>Payment failed (past due)</span><b>{plans.pastDue}</b></div>
              <div className="kv"><span>On a free trial now</span><b>{plans.trialing}</b></div>
              <div className="kv"><span>Trial to paid</span><b>{plans.trialsOver ? `${plans.trialsConverted} of ${plans.trialsOver} (${pct(plans.trialsConverted, plans.trialsOver)})` : "No trials yet"}</b></div>
            </div>
            <p className="mut sm">
              {source === "stripe"
                ? "Plan numbers come straight from Stripe, after ongoing promo codes like the founding discount. Yearly plans count as a twelfth each month. One-time charges like Done-for-you setup aren't counted."
                : "Stripe isn't connected here, so plan numbers come from each shop's current plan. Cancellation history needs Stripe."}
            </p>
          </section>

          <section>
            <h2>From sign-up to paying</h2>
            <div className="card">
              {[
                { k: "Made an account", n: shopUsers.length },
                { k: "Finished setup", n: finished.length },
                { k: "Got a booking", n: finishedWithBooking },
                { k: "Paying for a plan", n: plans.payingCount },
              ].map((s, i, arr) => (
                <div key={s.k} className="funnel">
                  <div className="row"><span>{s.k}</span><span className="sp" /><b>{s.n}</b>{i > 0 && <span className="mut sm">{pct(s.n, arr[0].n)}</span>}</div>
                  <span className="fb" style={{ width: `${arr[0].n ? Math.max(2, Math.round((s.n / arr[0].n) * 100)) : 0}%` }} />
                </div>
              ))}
            </div>
            <h2 className="mt24">Bookings and deposits</h2>
            <div className="card">
              <div className="kv"><span>Bookings (not counting cancelled)</span><b>{real.length}</b></div>
              <div className="kv"><span>Booked online by clients</span><b>{online} ({pct(online, real.length)})</b></div>
              <div className="kv"><span>Deposits collected for pros</span><b>{money(depositCents)} ({depositCount})</b></div>
              <div className="kv"><span>No-shows</span><b>{noShows}</b></div>
              <div className="kv"><span>Team members who joined a shop</span><b>{staff.filter((s) => s.active && s.role === "barber").length}</b></div>
            </div>
          </section>
        </div>

        <div className="cols mt24">
          <section>
            <h2>Signups per week</h2>
            <div className="card"><Bars data={weeklyCounts(shopUsers.map((u) => u.created), now)} label="Signups per week, last 8 weeks" /></div>
          </section>
          <section>
            <h2>Bookings per week</h2>
            <div className="card"><Bars data={weeklyCounts(bookingTimes, now)} label="Bookings made per week, last 8 weeks" /></div>
          </section>
        </div>
        <p className="mut sm">Each bar is one week, labelled by the day it starts.</p>

        <h2 className="mt24" id="leads">Founders and leads</h2>
        {foundersError ? (
          <div className="card sm">Founders aren&rsquo;t set up yet. Run supabase-update-9-founders.sql in Supabase, then refresh. ({foundersError})</div>
        ) : (
          <p className="mut sm" style={{ margin: "0 0 8px" }}>
            <b>{foundersTaken} of {FOUNDING_SPOTS}</b> founding spots claimed{earlyList ? `, ${earlyList} on the early list` : ""}. Everyone who signed up is listed, so you can follow up with anyone.
            {" "}Offer: {founderOfferShort()} for as long as they stay subscribed. Mark &ldquo;Code sent&rdquo; once you DM or email a founder their code. Anyone still unpaid after their start-by date shows in red: release the spot and the first pro on the early list moves up.
          </p>
        )}
        {!foundersError && !statusReady && (
          <div className="card sm mt8">To use &ldquo;Code sent&rdquo; and &ldquo;Release spot&rdquo;, run supabase-update-11-founder-status.sql in Supabase, then refresh.</div>
        )}
        <AdminLeads rows={leads} />

        <h2 className="mt24" id="shops">Every shop ({businesses.length})</h2>
        <div className="card scroll-x">
          <table className="cmp adm shops">
            <thead>
              <tr><th>Shop</th><th>Plan</th><th>Team</th><th>Bookings</th><th>Last booking</th><th>Joined</th><th>Deposits</th></tr>
            </thead>
            <tbody>
              {businesses.map((b) => {
                const sub = latestSub.get(b.id);
                const st = STATUS[sub?.status ?? b.subscription_status];
                const planName = PLANS.find((p) => p.id === (sub?.plan ?? b.plan))?.name ?? b.plan;
                const act = perShop.get(b.id);
                return (
                  <tr key={b.id}>
                    <td>
                      <Link href={`/${b.handle}`} target="_blank">{b.business_name}</Link>
                      <div className="mut sm">{b.pro_name}{b.city ? ` · ${b.city}` : ""}</div>
                      <div className="mut sm">{emailOf.get(b.owner_id) ?? ""}</div>
                    </td>
                    <td>
                      {st ? <>{planName} {b.plan === "shop" && b.chairs > 1 ? `(${b.chairs} chairs)` : ""}<div><span className={`pill ${st.cls}`}>{st.label}</span>{sub?.cancelling && <span className="pill d"> Cancelling</span>}</div></> : <span className="mut">No plan yet</span>}
                    </td>
                    <td>{team.get(b.id) ?? 1}</td>
                    <td>{act?.n ?? 0}</td>
                    <td>{act ? ago(act.last, now) : <span className="mut">None yet</span>}</td>
                    <td>{fmtDate(Date.parse(b.created_at), { month: "short", day: "numeric", year: "numeric" })}{!b.onboarded_at && <div className="mut sm">Setup not finished</div>}</td>
                    <td>{b.stripe_payments_status === "active" ? <span className="pill a">Ready</span> : b.stripe_payments_status === "none" ? <span className="mut">Not set up</span> : <span className="pill">{b.stripe_payments_status === "pending" ? "In progress" : "Needs info"}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {users.length > shopUsers.length && <p className="mut sm">{users.length - shopUsers.length} more accounts belong to team members who joined someone&rsquo;s shop, so they aren&rsquo;t counted as signups.</p>}
      </main>
    </div>
  );
}
