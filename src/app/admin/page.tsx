import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { AgentAvatar } from "@/components/AgentAvatar";
import { AgentOrb } from "@/components/AgentOrb";
import { AgentStudio } from "@/components/AgentStudio";
import { AdminCosts } from "@/components/AdminCosts";
import { AdminSupport, type SupportItem } from "@/components/AdminSupport";
import { AdminSetup, type SetupItem } from "@/components/AdminSetup";
import { loadSetupOrders } from "@/lib/setup-orders";
import { loadAdminData, loadCosts, loadMoneyMoves, loadSupportMessages, requireAdmin, type SupportRow } from "@/lib/admin";
import { countSince, summarizePlans } from "@/lib/admin-stats";
import {
  RANGES,
  buildAgents,
  changeLabel,
  greeting,
  parseRange,
  summarizeRange,
  summarizeRevenue,
  totalSpend,
  type Agent,
  type Cost,
  type RangeMoney,
} from "@/lib/command-center";
import { money } from "@/lib/money";
import { FOUNDING_SPOTS, founderStage } from "@/lib/founders";
import { loadFounderRows, type FounderRow } from "@/lib/founders-server";
import { PAID_STATUSES } from "@/lib/access";
import { plansOpenAt, plansOpenLabel } from "@/lib/launch";
import { zonedParts } from "@/lib/time";
import { SUPPORT_INSTAGRAM, SUPPORT_INSTAGRAM_URL, topicLabel } from "@/lib/support";

export const metadata: Metadata = { title: "Command center", robots: { index: false, follow: false } };

// Dates show in the owner's time zone. Set ADMIN_TIMEZONE in Vercel to change it.
const TZ = process.env.ADMIN_TIMEZONE || "America/Phoenix";
const DAY = 86400e3;

const TABS = [
  { id: "command", label: "Command" },
  { id: "studio", label: "Studio" },
  { id: "money", label: "Money" },
  { id: "sales", label: "Sales" },
  { id: "support", label: "Support" },
  { id: "ops", label: "Ops" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const MOOD: Record<Agent["mood"], string> = { good: "All good", busy: "On it", needs: "Needs you" };

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const dayOf = (t: number) => zonedParts(new Date(t), TZ).day;
const signed = (c: number) => `${c < 0 ? "−" : ""}${money(Math.abs(c))}`;

function ago(t: number, now: number) {
  const h = Math.floor((now - t) / 3600e3);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function Bars({ data }: { data: RangeMoney["bars"] }) {
  const max = Math.max(1, ...data.map((d) => d.cents));
  const every = data.length > 14 ? Math.ceil(data.length / 6) : 1;
  return (
    <div className="cc-bars" style={{ gridTemplateColumns: `repeat(${data.length},1fr)` }} role="img" aria-label="Money in over the range">
      {data.map((d, i) => (
        <div key={i} className="cc-bar" title={`${d.label}: ${money(d.cents)}`}>
          <span className="b" style={{ height: `${Math.max(d.cents > 0 ? 6 : 2, Math.round((Math.max(0, d.cents) / max) * 100))}%` }} />
          <span className="d">{(data.length - 1 - i) % every === 0 ? d.label : ""}</span>
        </div>
      ))}
    </div>
  );
}

function Label({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="cc-label">
      <span>{children}</span>
      <i />
      {right && <span className="cc-label-r">{right}</span>}
    </div>
  );
}

export default async function CommandCenter({ searchParams }: { searchParams: Promise<{ tab?: string; range?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const tab: Tab = TABS.some((t) => t.id === sp.tab) ? (sp.tab as Tab) : "command";
  const range = parseRange(sp.range);
  const href = (t: Tab, r = range) => `/admin?tab=${t}${r === 30 ? "" : `&range=${r}`}`;

  let data: Awaited<ReturnType<typeof loadAdminData>>;
  try {
    data = await loadAdminData();
  } catch (e) {
    return (
      <div className="admin cc pad">
        <h1 className="cc-title">Command</h1>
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
  const [movesR, costsR, supportR, foundersR, setupR] = await Promise.allSettled([loadMoneyMoves(now, 2 * range + 1), loadCosts(), loadSupportMessages(), loadFounderRows(), loadSetupOrders()]);
  const moves = movesR.status === "fulfilled" ? movesR.value : null;
  const stripeErr = movesR.status === "rejected";
  const revenue = moves ? summarizeRevenue(moves, now, today, dayOf) : null;
  const rangeMoney = moves ? summarizeRange(moves, now, range, dayOf) : null;
  const costsReady = costsR.status === "fulfilled";
  const costs: Cost[] = costsReady ? costsR.value : [];
  const spend = totalSpend(costs);
  const spendRange = Math.round((spend * range) / 30);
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
  const signupsRange = countSince(signupTimes, now, range);
  const signupsPrevRange = countSince(signupTimes, now, 2 * range) - signupsRange;
  const shopOf = new Map(businesses.map((b) => [b.owner_id, b]));
  const finished = businesses.filter((b) => b.onboarded_at);
  const stuck = shopUsers.filter((u) => u.created < now - 2 * DAY && !shopOf.get(u.id)?.onboarded_at);
  const newPaidRange = subs.filter((s) => (s.status === "active" || s.status === "past_due") && s.created >= now - range * DAY).length;

  // Founders.
  const latestStatus = new Map<string, string>();
  for (const s of [...subs].sort((a, b) => a.created - b.created)) latestStatus.set(s.businessId, s.status);
  const subscribed = (id: string) => PAID_STATUSES.includes(latestStatus.get(id) ?? businesses.find((b) => b.id === id)?.subscription_status ?? "");
  const stages = founders.map((f) => founderStage(f, subscribed(f.business_id), now));
  const foundersTaken = founders.filter((f) => f.kind === "founder").length;
  const foundersPaid = stages.filter((s) => s === "subscribed").length;
  const codesToSend = stages.filter((s) => s === "claimed").length;

  // Bookings and deposits.
  const real = appts.filter((a) => a.status !== "cancelled");
  const bookingsToday = real.filter((a) => dayOf(Date.parse(a.starts_at)) === today).length;
  const bookings7d = countSince(real.map((a) => Date.parse(a.created_at)), now, 7);
  const bookingsRange = countSince(real.map((a) => Date.parse(a.created_at)), now, range);
  const paidDeposits = appts.filter((a) => a.deposit_status === "paid" || a.deposit_status === "kept");
  const depositsToday = paidDeposits.filter((a) => dayOf(Date.parse(a.created_at)) === today).reduce((t, a) => t + a.deposit_cents, 0);
  const depositsRange = paidDeposits.filter((a) => Date.parse(a.created_at) > now - range * DAY).reduce((t, a) => t + a.deposit_cents, 0);
  const noPayments = finished.filter((b) => b.stripe_payments_status === "none");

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
    stuckInSetup: stuck.length,
    foundersReady,
    foundersTaken,
    foundingSpots: FOUNDING_SPOTS,
    earlyList: founders.filter((f) => f.kind === "waitlist").length,
    codesToSend,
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
    shopsWithoutPayments: noPayments.length,
    liveShops: finished.length,
  });
  const todos = agents.flatMap((a) => a.todos.map((t) => ({ t, a })));
  const needing = agents.filter((a) => a.mood === "needs").length;
  const profitRange = rangeMoney ? rangeMoney.totalCents - rangeMoney.feesCents - spendRange : null;
  const myName = (shopOf.get(me.id)?.pro_name ?? "").split(" ")[0];
  const stamp = new Date(now).toLocaleString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const launchDays = Math.ceil((openAt - now) / DAY);
  const rangeWord = `last ${range} days`;

  const supportItems: SupportItem[] = support.map((m) => ({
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

  const setupReady = setupR.status === "fulfilled";
  const setupItems: SetupItem[] = (setupReady ? setupR.value : []).map((o) => ({
    id: o.id,
    business: o.business_name,
    handle: o.handle,
    email: o.email,
    plan: o.plan,
    amount: money(o.amount_cents),
    status: o.status,
    intake: o.intake ?? {},
    intakeSent: !!o.intake_at,
    when: ago(Date.parse(o.created_at), now),
  }));
  const setupTodo = setupItems.filter((o) => o.status === "new" || o.status === "in_progress").length;

  const rangePicker = (
    <div className="cc-range" role="group" aria-label="Time range">
      {RANGES.map((r) => (
        <Link key={r} href={href(tab, r)} className={r === range ? "on" : ""} aria-current={r === range ? "true" : undefined} scroll={false}>
          Last {r} days
        </Link>
      ))}
    </div>
  );

  return (
    <div className="admin cc">
      <header className="top cc-top">
        <Logo href="/app" />
        <span className="sp" />
        {testMode && source === "stripe" && <span className="pill cc-test">Test mode</span>}
        <Link className="btn ghost sm" href="/admin/details">All details</Link>
      </header>

      <div className="cc-head">
        <h1 className="cc-title">{TABS.find((t) => t.id === tab)!.label}</h1>
        <nav className="cc-tabs" aria-label="Command center sections">
          {TABS.map((t) => (
            <Link key={t.id} href={href(t.id)} className={t.id === tab ? "on" : ""} aria-current={t.id === tab ? "page" : undefined} scroll={false}>
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      <main className="pad">
        {tab === "command" && (
          <>
            <p className="cc-kicker">
              {greeting(Math.floor(clock.minutes / 60))}
              {myName ? `, ${myName}` : ""} · {stamp}
            </p>
            {rangePicker}

            <Link href={href("studio")} className={`cc-outbox${todos.length ? " hot" : ""}`}>
              <span className="cc-tag big">Needs you</span>
              <span>{todos.length ? `${todos.length} ${todos.length === 1 ? "thing" : "things"} today` : "nothing waiting"}{launchDays > 0 ? ` · plans open ${plansOpenLabel(openAt)}` : ""}</span>
            </Link>

            {(stripeErr || !moves) && (
              <div className="card mt8 sm">{stripeErr ? "Stripe didn't answer, so revenue is missing. Refresh in a minute." : "Stripe isn't connected here, so revenue is missing."}</div>
            )}

            <Label>Overview</Label>
            <div className="cc-panel">
              <AgentOrb label={`${agents.length} agents online · ${needing ? `${needing} need${needing === 1 ? "s" : ""} you` : "all clear"}`} />
            </div>

            <Label right={rangeWord}>Your numbers</Label>
            <div className="cc-kpis">
              <div className="cc-kpi">
                <span className="cc-k">Money in</span>
                <b>{rangeMoney ? money(rangeMoney.totalCents) : "–"}</b>
                <span className="cc-d">{rangeMoney ? <>prev: {money(rangeMoney.prevTotalCents)} <em className={rangeMoney.totalCents >= rangeMoney.prevTotalCents ? "cc-up" : "cc-down"}>{changeLabel(rangeMoney.totalCents, rangeMoney.prevTotalCents)}</em></> : "needs Stripe"}</span>
              </div>
              <div className="cc-kpi">
                <span className="cc-k">MRR</span>
                <b className="mint">{money(plans.mrrCents)}</b>
                <span className="cc-d">{money(plans.mrrCents * 12)} a year · {plans.payingCount} paying · +{newPaidRange}</span>
              </div>
              <div className="cc-kpi">
                <span className="cc-k">Profit</span>
                <b className={profitRange === null ? "" : profitRange >= 0 ? "mint" : "neg"}>{profitRange === null ? "–" : signed(profitRange)}</b>
                <span className="cc-d">in − fees − {money(spendRange)} spend</span>
              </div>
              <div className="cc-kpi">
                <span className="cc-k">Signups</span>
                <b>{signupsRange}</b>
                <span className="cc-d">prev: {signupsPrevRange} <em className={signupsRange >= signupsPrevRange ? "cc-up" : "cc-down"}>{changeLabel(signupsRange, signupsPrevRange)}</em></span>
              </div>
              <div className="cc-kpi">
                <span className="cc-k">Open support</span>
                <b className={openMsgs.length ? "warn" : ""}>{supportReady ? openMsgs.length : "–"}</b>
                <span className="cc-d">{openMsgs.length ? "waiting on you" : "inbox zero"}</span>
              </div>
              <div className="cc-kpi">
                <span className="cc-k">Bookings</span>
                <b>{bookingsRange}</b>
                <span className="cc-d">{bookingsToday} on calendars today</span>
              </div>
            </div>

            {todos.length > 0 && (
              <>
                <Label>Needs you today</Label>
                <ul className="cc-panel cc-todos">
                  {todos.map(({ t, a }) => (
                    <li key={`${a.id}-${t}`}>
                      <span className={`cc-dot a-${a.id}`} aria-hidden="true" />
                      <span>{t}</span>
                      <span className="cc-who">{a.name}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <Label right={<Link href={href("studio")}>Studio →</Link>}>Agents</Label>
            <div className="cc-agents">
              {agents.map((a) => (
                <article key={a.id} className={`cc-agent a-${a.id} m-${a.mood}`}>
                  <div className="cc-agent-top">
                    <AgentAvatar id={a.id} mood={a.mood} size={44} />
                    <div>
                      <b className="cc-name">{a.name}</b>
                      <div className="cc-role">{a.role}</div>
                    </div>
                    <span className="sp" />
                    <span className={`cc-mood m-${a.mood}`}>{MOOD[a.mood]}</span>
                  </div>
                  <p className="cc-say">{a.headline}</p>
                  {a.action && <a className="cc-act" href={a.action.href}>{a.action.label} →</a>}
                </article>
              ))}
            </div>
          </>
        )}

        {tab === "studio" && (
          <>
            <p className="cc-kicker">Your team at work · tap an agent</p>
            <AgentStudio agents={agents} />
            <p className="cc-note">Agents read your numbers each time you open this page and report in plain words. They don&rsquo;t send anything on their own.</p>
          </>
        )}

        {tab === "money" && (
          <>
            {rangePicker}
            <Label right={rangeWord}>Revenue</Label>
            <div className="cc-panel">
              {rangeMoney ? (
                <>
                  <div className="cc-big">
                    <b>{money(rangeMoney.totalCents)}</b>
                    <span>prev: {money(rangeMoney.prevTotalCents)} <em className={rangeMoney.totalCents >= rangeMoney.prevTotalCents ? "cc-up" : "cc-down"}>{changeLabel(rangeMoney.totalCents, rangeMoney.prevTotalCents)}</em></span>
                  </div>
                  <Bars data={rangeMoney.bars} />
                  <div className="kv"><span>Today</span><b>{revenue ? money(revenue.todayCents) : "–"}</b></div>
                  <div className="kv"><span>Stripe fees</span><b>{money(rangeMoney.feesCents)}</b></div>
                  <div className="kv"><span>Refunds</span><b>{money(rangeMoney.refundsCents)}</b></div>
                  <div className="kv"><span>Spend ({range} days)</span><b>{money(spendRange)}</b></div>
                  <div className="kv"><span className="cc-ink">Profit</span><b className={profitRange !== null && profitRange >= 0 ? "mint" : "neg"}>{profitRange === null ? "–" : signed(profitRange)}</b></div>
                </>
              ) : (
                <p className="mut sm">Revenue shows once Stripe answers.</p>
              )}
            </div>
            <p className="cc-note">Plan payments to SideKick, after refunds and before Stripe fees.{testMode ? " Stripe is in test mode, so these are test payments." : ""}</p>

            <Label>MRR</Label>
            <div className="cc-panel">
              <div className="cc-big"><b className="mint">{money(plans.mrrCents)}</b><span>{money(plans.mrrCents * 12)} a year · {plans.payingCount} paying</span></div>
              {plans.byPlan.map((p) => (
                <div key={p.id} className="kv"><span>{p.name} · {p.count}</span><b>{money(p.mrrCents)}</b></div>
              ))}
              <div className="kv"><span>Cancelled, 30 days (churn)</span><b>{source === "stripe" ? `${plans.cancelled30d}${plans.payingCount + plans.cancelled30d ? ` · ${pct(plans.cancelled30d, plans.payingCount + plans.cancelled30d)}` : ""}` : "–"}</b></div>
              <div className="kv"><span>Set to cancel</span><b>{source === "stripe" ? plans.cancelling : "–"}</b></div>
              <div className="kv"><span>Failed payments</span><b>{plans.pastDue}</b></div>
            </div>
            <p className="cc-note">The yearly number is MRR × 12: what today&rsquo;s plans bring in over a year if nobody joins or leaves. {source === "stripe" ? "Founding discounts are taken off." : "Promo codes show once Stripe answers."} One-time Done-for-you setup isn&rsquo;t counted.</p>

            <div id="spend" />
            <Label right={costsReady ? `${money(spend)} / month` : undefined}>Spend</Label>
            {costsReady ? (
              <div className="cc-panel">
                <p className="cc-note" style={{ marginTop: 0 }}>What running SideKick costs each month. Tap a line to change it.</p>
                <AdminCosts costs={costs} />
                <div className="kv mt8"><span className="cc-ink">Total per month</span><b>{money(spend)}</b></div>
              </div>
            ) : (
              <div className="cc-panel sm">To track spend, paste supabase-update-13-costs.sql into the Supabase SQL Editor and press Run, then refresh.</div>
            )}
          </>
        )}

        {tab === "sales" && (
          <>
            {rangePicker}
            <Label right={rangeWord}>Sales</Label>
            <div className="cc-kpis">
              <div className="cc-kpi"><span className="cc-k">Signups</span><b>{signupsRange}</b><span className="cc-d">prev: {signupsPrevRange} <em className={signupsRange >= signupsPrevRange ? "cc-up" : "cc-down"}>{changeLabel(signupsRange, signupsPrevRange)}</em></span></div>
              <div className="cc-kpi"><span className="cc-k">New paying</span><b>{newPaidRange}</b><span className="cc-d">{plans.payingCount} paying now</span></div>
            </div>
            <Label>Funnel · all time</Label>
            <div className="cc-panel">
              {[
                { k: "Signed up", n: shopUsers.length },
                { k: "Finished setup", n: finished.length },
                { k: "Claimed a founding spot", n: foundersTaken },
                { k: "Paying", n: plans.payingCount },
              ].map((s, i, arr) => (
                <div key={s.k} className="funnel">
                  <div className="row"><span>{s.k}</span><span className="sp" /><b>{s.n}</b>{i > 0 && <span className="mut sm">{pct(s.n, arr[0].n)}</span>}</div>
                  <span className="fb" style={{ width: `${arr[0].n ? Math.max(2, Math.round((s.n / arr[0].n) * 100)) : 0}%` }} />
                </div>
              ))}
            </div>
            <Label right={`${FOUNDING_SPOTS} spots`}>Founders</Label>
            <div className="cc-panel">
              {foundersReady ? (
                <>
                  <div className="cc-meter"><span style={{ width: `${Math.min(100, Math.round((foundersTaken / FOUNDING_SPOTS) * 100))}%` }} /></div>
                  <div className="kv"><span>Claimed</span><b>{foundersTaken} of {FOUNDING_SPOTS}</b></div>
                  <div className="kv"><span>Now paying</span><b>{foundersPaid}</b></div>
                  <div className="kv"><span>Code not sent yet</span><b>{codesToSend}</b></div>
                  <div className="kv"><span>Early list</span><b>{founders.filter((f) => f.kind === "waitlist").length}</b></div>
                </>
              ) : (
                <p className="mut sm">Run supabase-update-9-founders.sql to turn on founding spots.</p>
              )}
              <Link className="cc-act" href="/admin/details#leads">Every lead and founder →</Link>
            </div>
            <div id="setup" />
            <Label right={setupReady ? `${setupTodo} to do` : undefined}>Done-for-you setups</Label>
            {setupReady ? (
              <AdminSetup items={setupItems} />
            ) : (
              <div className="cc-panel sm">To track setup orders, paste supabase-update-15-setup-service.sql into the Supabase SQL Editor and press Run, then refresh.</div>
            )}
            {stuck.length > 0 && (
              <>
                <Label right={`${stuck.length}`}>Started setup, then stopped</Label>
                <ul className="cc-panel cc-list">
                  {stuck.slice(0, 8).map((u) => (
                    <li key={u.id}><span>{shopOf.get(u.id)?.business_name || "Setup not started"}</span><a href={`mailto:${u.email}`}>{u.email}</a></li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}

        {tab === "support" && (
          <>
            <Label right={`${openMsgs.length} open`}>Support inbox</Label>
            {supportReady ? (
              <>
                <p className="cc-note" style={{ marginTop: 0 }}>Messages pros send from Help &amp; support in the app. Tap their email to reply. Instagram DMs go to <a href={SUPPORT_INSTAGRAM_URL} target="_blank" rel="noreferrer">@{SUPPORT_INSTAGRAM}</a>.</p>
                <AdminSupport items={supportItems} />
              </>
            ) : (
              <div className="cc-panel sm">The support inbox isn&rsquo;t set up yet. Run supabase-update-10-support.sql in Supabase, then refresh.</div>
            )}
          </>
        )}

        {tab === "ops" && (
          <>
            {rangePicker}
            <Label>Today</Label>
            <div className="cc-kpis">
              <div className="cc-kpi"><span className="cc-k">On calendars</span><b>{bookingsToday}</b><span className="cc-d">appointments today</span></div>
              <div className="cc-kpi"><span className="cc-k">Deposits for pros</span><b>{money(depositsToday)}</b><span className="cc-d">{money(depositsRange)} in {range} days</span></div>
            </div>
            <Label right={rangeWord}>Admin</Label>
            <div className="cc-panel">
              <div className="kv"><span>Pros signed up</span><b>{shopUsers.length}</b></div>
              <div className="kv"><span>Shops set up</span><b>{finished.length}</b></div>
              <div className="kv"><span>Team members in shops</span><b>{staff.filter((s) => s.active && s.role === "barber").length}</b></div>
              <div className="kv"><span>Bookings made</span><b>{bookingsRange}</b></div>
              <div className="kv"><span>Shops without card payments</span><b>{noPayments.length}</b></div>
            </div>
            {noPayments.length > 0 && (
              <>
                <Label>Card payments not on</Label>
                <ul className="cc-panel cc-list">
                  {noPayments.slice(0, 10).map((b) => (
                    <li key={b.id}><Link href={`/${b.handle}`} target="_blank">{b.business_name}</Link><span>{b.pro_name}</span></li>
                  ))}
                </ul>
              </>
            )}
            <Link className="cc-act" href="/admin/details#shops">Every shop →</Link>
          </>
        )}

        <p className="cc-note mt24">Updated {stamp}. Refresh for the latest. Only emails in ADMIN_EMAILS can see this page.</p>
      </main>
    </div>
  );
}
