import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { AgentAvatar } from "@/components/AgentAvatar";
import { AdminCosts } from "@/components/AdminCosts";
import { loadAdminData, loadCosts, loadMoneyMoves, loadSupportMessages, requireAdmin, type SupportRow } from "@/lib/admin";
import { countSince, summarizePlans } from "@/lib/admin-stats";
import { buildAgents, greeting, profit30, summarizeRevenue, totalSpend, type Agent, type Cost, type Revenue } from "@/lib/command-center";
import { money } from "@/lib/money";
import { FOUNDING_SPOTS, founderStage } from "@/lib/founders";
import { loadFounderRows, type FounderRow } from "@/lib/founders-server";
import { PAID_STATUSES } from "@/lib/access";
import { plansOpenAt, plansOpenLabel } from "@/lib/launch";
import { zonedParts } from "@/lib/time";
import { topicLabel } from "@/lib/support";

export const metadata: Metadata = { title: "Command center", robots: { index: false, follow: false } };

// Dates show in the owner's time zone. Set ADMIN_TIMEZONE in Vercel to change it.
const TZ = process.env.ADMIN_TIMEZONE || "America/Phoenix";
const DAY = 86400e3;

const MOOD: Record<Agent["mood"], string> = { good: "All good", busy: "On it", needs: "Needs you" };

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const dayOf = (t: number) => zonedParts(new Date(t), TZ).day;

function MoneyBars({ data }: { data: Revenue["daily"] }) {
  const max = Math.max(1, ...data.map((d) => d.cents));
  return (
    <div className="cc-bars" role="img" aria-label="Money in per day, last 14 days">
      {data.map((d, i) => (
        <div key={d.day} className="cc-bar" title={`${d.day}: ${money(d.cents)}`}>
          <span className="b" style={{ height: `${Math.max(d.cents > 0 ? 6 : 2, Math.round((Math.max(0, d.cents) / max) * 100))}%` }} />
          <span className="d">{i === 0 || i === data.length - 1 || i === 7 ? Number(d.day.slice(8)) : ""}</span>
        </div>
      ))}
    </div>
  );
}

export default async function CommandCenter() {
  const me = await requireAdmin();
  let data: Awaited<ReturnType<typeof loadAdminData>>;
  try {
    data = await loadAdminData();
  } catch (e) {
    return (
      <div className="admin cc pad">
        <h1>Command center</h1>
        <div className="card mt16">
          <b>Couldn&rsquo;t load the numbers.</b>
          <p className="mut sm">{e instanceof Error ? e.message : String(e)}</p>
          <p className="sm">Check that SUPABASE_SECRET_KEY in Vercel is the Supabase secret key (starts with sb_secret_), then refresh.</p>
        </div>
      </div>
    );
  }
  const { now, users, businesses, appts, staff, subs, source, testMode } = data;
  const today = dayOf(now);
  const clock = zonedParts(new Date(now), TZ);

  // Each piece loads on its own, so one missing SQL update doesn't blank the whole page.
  const [movesR, costsR, supportR, foundersR] = await Promise.allSettled([loadMoneyMoves(now), loadCosts(), loadSupportMessages(), loadFounderRows()]);
  const moves = movesR.status === "fulfilled" ? movesR.value : null;
  const stripeErr = movesR.status === "rejected";
  const revenue = moves ? summarizeRevenue(moves, now, today, dayOf) : null;
  const costsReady = costsR.status === "fulfilled";
  const costs: Cost[] = costsReady ? costsR.value : [];
  const spend = totalSpend(costs);
  const supportReady = supportR.status === "fulfilled";
  const support: SupportRow[] = supportReady ? supportR.value : [];
  const openMsgs = support.filter((m) => m.status === "open");
  const foundersReady = foundersR.status === "fulfilled";
  const founders: FounderRow[] = foundersReady ? foundersR.value : [];

  const plans = summarizePlans(subs, now);

  // People: barbers who joined someone's shop aren't separate signups.
  const barberIds = new Set(staff.filter((s) => s.role === "barber" && s.user_id).map((s) => s.user_id));
  const shopUsers = users.filter((u) => !barberIds.has(u.id));
  const signupTimes = shopUsers.map((u) => u.created);
  const signupsToday = signupTimes.filter((t) => dayOf(t) === today).length;
  const signups7d = countSince(signupTimes, now, 7);
  const signupsPrev7d = countSince(signupTimes, now, 14) - signups7d;
  const shopOf = new Map(businesses.map((b) => [b.owner_id, b]));
  const finished = businesses.filter((b) => b.onboarded_at);
  const stuck = shopUsers.filter((u) => u.created < now - 2 * DAY && !shopOf.get(u.id)?.onboarded_at).length;

  // Founders.
  const latestStatus = new Map<string, string>();
  for (const s of [...subs].sort((a, b) => a.created - b.created)) latestStatus.set(s.businessId, s.status);
  const subscribed = (id: string) => PAID_STATUSES.includes(latestStatus.get(id) ?? businesses.find((b) => b.id === id)?.subscription_status ?? "");
  const stages = founders.map((f) => founderStage(f, subscribed(f.business_id), now));
  const foundersTaken = founders.filter((f) => f.kind === "founder").length;
  const foundersPaid = stages.filter((s) => s === "subscribed").length;

  // Bookings and deposits.
  const real = appts.filter((a) => a.status !== "cancelled");
  const bookingsToday = real.filter((a) => dayOf(Date.parse(a.starts_at)) === today).length;
  const bookings7d = countSince(real.map((a) => Date.parse(a.created_at)), now, 7);
  const paidDeposits = appts.filter((a) => a.deposit_status === "paid" || a.deposit_status === "kept");
  const depositsToday = paidDeposits.filter((a) => dayOf(Date.parse(a.created_at)) === today).reduce((t, a) => t + a.deposit_cents, 0);
  const deposits30 = paidDeposits.filter((a) => Date.parse(a.created_at) > now - 30 * DAY).reduce((t, a) => t + a.deposit_cents, 0);
  const shopsWithoutPayments = finished.filter((b) => b.stripe_payments_status === "none").length;

  const openAt = plansOpenAt();
  const agents = buildAgents({
    now,
    plansOpenAt: openAt,
    testMode,
    revenue,
    mrrCents: plans.mrrCents,
    paying: plans.payingCount,
    newPaid7d: plans.newPaid7d,
    cancelled30d: source === "stripe" ? plans.cancelled30d : null,
    cancelling: source === "stripe" ? plans.cancelling : null,
    pastDue: plans.pastDue,
    signupsToday,
    signups7d,
    signupsPrev7d,
    totalSignups: shopUsers.length,
    finishedSetup: finished.length,
    stuckInSetup: stuck,
    foundersReady,
    foundersTaken,
    foundingSpots: FOUNDING_SPOTS,
    earlyList: founders.filter((f) => f.kind === "waitlist").length,
    codesToSend: stages.filter((s) => s === "claimed").length,
    foundersPastDeadline: stages.filter((s) => s === "expired").length,
    supportReady,
    openSupport: openMsgs.length,
    oldestOpenHours: openMsgs.length ? Math.floor((now - Math.min(...openMsgs.map((m) => Date.parse(m.created_at)))) / 3600e3) : 0,
    costsReady,
    spendCents: spend,
    costsAtZero: costs.filter((c) => !c.monthly_cents).length,
    bookingsToday,
    bookings7d,
    depositsTodayCents: depositsToday,
    shopsWithoutPayments,
    liveShops: finished.length,
  });
  const todos = agents.flatMap((a) => a.todos.map((t) => ({ t, a })));
  const profit = profit30(revenue, spend);
  const myName = (shopOf.get(me.id)?.pro_name ?? "").split(" ")[0];
  const stamp = new Date(now).toLocaleString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const launchDays = Math.ceil((openAt - now) / DAY);

  const funnel = [
    { k: "Signed up", n: shopUsers.length },
    { k: "Finished setup", n: finished.length },
    { k: "Claimed a founding spot", n: foundersTaken },
    { k: "Paying", n: plans.payingCount },
  ];

  return (
    <div className="admin cc">
      <header className="top cc-top">
        <Logo href="/app" />
        <span className="cc-live"><i /> Live</span>
        <span className="sp" />
        {testMode && source === "stripe" && <span className="pill cc-test">Test mode</span>}
        <Link className="btn ghost sm" href="/admin/details">All details</Link>
      </header>
      <main className="pad">
        <p className="cc-kicker">Command center · {stamp}</p>
        <h1>
          {greeting(Math.floor(clock.minutes / 60))}
          {myName ? `, ${myName}` : ""}.
        </h1>
        <p className="mut cc-sub">
          {todos.length ? `${todos.length} ${todos.length === 1 ? "thing needs" : "things need"} you today.` : "Nothing needs you right now."}
          {launchDays > 0 ? ` Plans open ${plansOpenLabel(openAt)} (${launchDays} ${launchDays === 1 ? "day" : "days"}).` : ""}
        </p>

        {(stripeErr || !moves) && (
          <div className="card mt8 sm">
            {stripeErr ? "Stripe didn't answer, so today's revenue is missing. Refresh in a minute." : "Stripe isn't connected here, so revenue is missing."}
          </div>
        )}

        <div className="cc-kpis mt16">
          <div className="cc-kpi hero">
            <span className="mut sm">Money in today</span>
            <b>{revenue ? money(revenue.todayCents) : "–"}</b>
            <span className="mut sm">{revenue ? `${money(revenue.d7Cents)} this week` : "Needs Stripe"}</span>
          </div>
          <div className="cc-kpi">
            <span className="mut sm">MRR</span>
            <b className="mint">{money(plans.mrrCents)}</b>
            <span className="mut sm">{plans.payingCount} paying · +{plans.newPaid7d} wk</span>
          </div>
          <div className="cc-kpi">
            <span className="mut sm">Last 30 days</span>
            <b>{revenue ? money(revenue.d30Cents) : "–"}</b>
            <span className="mut sm">{revenue ? `${money(revenue.feesD30Cents)} Stripe fees` : "Needs Stripe"}</span>
          </div>
          <div className="cc-kpi">
            <span className="mut sm">Spend / month</span>
            <b>{costsReady ? money(spend) : "–"}</b>
            <span className="mut sm">{costsReady ? `${costs.length} costs` : "Run SQL update 13"}</span>
          </div>
          <div className="cc-kpi">
            <span className="mut sm">Profit, 30 days</span>
            <b className={profit === null ? "" : profit >= 0 ? "mint" : "neg"}>{profit === null ? "–" : `${profit < 0 ? "−" : ""}${money(Math.abs(profit))}`}</b>
            <span className="mut sm">in − fees − spend</span>
          </div>
          <div className="cc-kpi">
            <span className="mut sm">Signups today</span>
            <b>{signupsToday}</b>
            <span className="mut sm">{signups7d} this week</span>
          </div>
          <div className="cc-kpi">
            <span className="mut sm">Open support</span>
            <b className={openMsgs.length ? "warn" : ""}>{supportReady ? openMsgs.length : "–"}</b>
            <span className="mut sm">{openMsgs.length ? "waiting on you" : "inbox zero"}</span>
          </div>
        </div>

        {todos.length > 0 && (
          <section className="mt24">
            <h2>Needs you today</h2>
            <ul className="card cc-todos">
              {todos.map(({ t, a }) => (
                <li key={`${a.id}-${t}`}>
                  <span className={`cc-dot a-${a.id}`} aria-hidden="true" />
                  <span>{t}</span>
                  <span className="mut sm cc-who">{a.name}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt24">
          <div className="row"><h2>Your agents</h2><span className="sp" /><span className="mut sm">{agents.length} online</span></div>
          <div className="cc-agents">
            {agents.map((a) => (
              <article key={a.id} className={`cc-agent a-${a.id} m-${a.mood}`}>
                <div className="cc-agent-top">
                  <AgentAvatar id={a.id} mood={a.mood} />
                  <div>
                    <b className="cc-name">{a.name}</b>
                    <div className="mut sm">{a.role} agent</div>
                  </div>
                  <span className="sp" />
                  <span className={`cc-mood m-${a.mood}`}>{MOOD[a.mood]}</span>
                </div>
                <p className="cc-say">&ldquo;{a.headline}&rdquo;</p>
                <ul className="cc-lines">
                  {a.lines.map((l) => <li key={l}>{l}</li>)}
                </ul>
                {a.action && (
                  a.action.href.startsWith("#") ? <a className="cc-act" href={a.action.href}>{a.action.label} →</a> : <Link className="cc-act" href={a.action.href}>{a.action.label} →</Link>
                )}
              </article>
            ))}
          </div>
          <p className="mut sm">Agents read your numbers each time you open this page and report in plain words. They don&rsquo;t send anything on their own.</p>
        </section>

        <div className="cols mt24">
          <section>
            <h2>Revenue</h2>
            <div className="card">
              {revenue ? (
                <>
                  <div className="row"><span className="mut sm">Money in per day, last 14 days</span><span className="sp" /><b>{money(revenue.daily.reduce((t, d) => t + d.cents, 0))}</b></div>
                  <MoneyBars data={revenue.daily} />
                  <div className="kv"><span>Today</span><b>{money(revenue.todayCents)}</b></div>
                  <div className="kv"><span>Last 7 days</span><b>{money(revenue.d7Cents)}</b></div>
                  <div className="kv"><span>Last 30 days</span><b>{money(revenue.d30Cents)}</b></div>
                  <div className="kv"><span>Refunds, 30 days</span><b>{money(revenue.refundsD30Cents)}</b></div>
                </>
              ) : (
                <p className="mut sm">Revenue shows once Stripe answers.</p>
              )}
            </div>
            <p className="mut sm">Plan payments to SideKick, after refunds and before Stripe fees. Pros&rsquo; deposits go to their own Stripe, so they&rsquo;re under Admin.</p>

            <h2 className="mt24">MRR and members</h2>
            <div className="card">
              {plans.byPlan.map((p) => (
                <div key={p.id} className="kv"><span>{p.name} · {p.count}</span><b>{money(p.mrrCents)}</b></div>
              ))}
              <div className="kv"><span><b className="cc-ink">Total MRR</b></span><b className="mint">{money(plans.mrrCents)}</b></div>
              <div className="kv"><span>Cancelled, 30 days (churn)</span><b>{source === "stripe" ? `${plans.cancelled30d}${plans.payingCount + plans.cancelled30d ? ` · ${pct(plans.cancelled30d, plans.payingCount + plans.cancelled30d)}` : ""}` : "–"}</b></div>
              <div className="kv"><span>Set to cancel</span><b>{source === "stripe" ? plans.cancelling : "–"}</b></div>
              <div className="kv"><span>Failed payments</span><b>{plans.pastDue}</b></div>
            </div>
          </section>

          <section>
            <h2>Sales</h2>
            <div className="card">
              {funnel.map((s, i, arr) => (
                <div key={s.k} className="funnel">
                  <div className="row"><span>{s.k}</span><span className="sp" /><b>{s.n}</b>{i > 0 && <span className="mut sm">{pct(s.n, arr[0].n)}</span>}</div>
                  <span className="fb" style={{ width: `${arr[0].n ? Math.max(2, Math.round((s.n / arr[0].n) * 100)) : 0}%` }} />
                </div>
              ))}
              <div className="kv mt8"><span>Signups today</span><b>{signupsToday}</b></div>
              <div className="kv"><span>Signups this week</span><b>{signups7d}</b></div>
              <div className="kv"><span>Founders now paying</span><b>{foundersReady ? `${foundersPaid} of ${foundersTaken}` : "–"}</b></div>
            </div>

            <h2 className="mt24">Support</h2>
            <div className="card">
              {!supportReady ? (
                <p className="mut sm">Run supabase-update-10-support.sql to turn on the inbox.</p>
              ) : openMsgs.length === 0 ? (
                <p className="mut sm" style={{ margin: 0 }}>No open messages. Nice.</p>
              ) : (
                <ul className="cc-msgs">
                  {openMsgs.slice(0, 3).map((m) => (
                    <li key={m.id}>
                      <div className="row"><b>{m.name || "A pro"}</b><span className="mut sm">{m.business_name}</span><span className="sp" /><span className="pill">{topicLabel(m.topic)}</span></div>
                      <p className="sm">{m.message.length > 120 ? `${m.message.slice(0, 120)}…` : m.message}</p>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="cc-act" href="/admin/details#support">Open the inbox →</Link>
            </div>

            <h2 className="mt24">Admin</h2>
            <div className="card">
              <div className="kv"><span>Pros signed up</span><b>{shopUsers.length}</b></div>
              <div className="kv"><span>Shops set up</span><b>{finished.length}</b></div>
              <div className="kv"><span>Team members in shops</span><b>{staff.filter((s) => s.active && s.role === "barber").length}</b></div>
              <div className="kv"><span>Bookings on calendars today</span><b>{bookingsToday}</b></div>
              <div className="kv"><span>Bookings made this week</span><b>{bookings7d}</b></div>
              <div className="kv"><span>Deposits for pros, today</span><b>{money(depositsToday)}</b></div>
              <div className="kv"><span>Deposits for pros, 30 days</span><b>{money(deposits30)}</b></div>
              <div className="kv"><span>Shops without card payments</span><b>{shopsWithoutPayments}</b></div>
            </div>
          </section>
        </div>

        <section className="mt24" id="spend">
          <h2>Spend</h2>
          {costsReady ? (
            <div className="card">
              <p className="mut sm" style={{ marginTop: 0 }}>What running SideKick costs each month. Tap a line to change it. Profit uses this total.</p>
              <AdminCosts costs={costs} />
              <div className="kv mt8"><span><b className="cc-ink">Total per month</b></span><b>{money(spend)}</b></div>
              {revenue && <div className="kv"><span>Stripe fees, 30 days (added automatically)</span><b>{money(revenue.feesD30Cents)}</b></div>}
            </div>
          ) : (
            <div className="card sm">To track spend, paste supabase-update-13-costs.sql into the Supabase SQL Editor and press Run, then refresh.</div>
          )}
        </section>

        <p className="mut sm mt24">Refresh the page for the latest numbers. Only emails in ADMIN_EMAILS can see this page.</p>
      </main>
    </div>
  );
}
