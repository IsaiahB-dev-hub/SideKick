import Link from "next/link";
import type { Metadata } from "next";
import { loadTeam, requireBusiness } from "@/lib/data";
import { firstName } from "@/lib/text";
import type { Staff } from "@/lib/types";
import { money, shopCut } from "@/lib/money";
import { addDays, fmtDay, weekStart, zonedParts, zonedToUtc } from "@/lib/time";

export const metadata: Metadata = { title: "Money" };

type Row = { staff_id: string; starts_at: string; status: string; price_cents: number; tip_cents: number; deposit_cents: number; fee_cents: number; deposit_status: string | null };
type Range = "week" | "month" | "year";

/** What the pro actually took in for one appointment. */
function earned(a: Row) {
  if (a.status === "done") return a.price_cents + a.tip_cents;
  // No-show or late cancel: fee_cents already includes a kept deposit (see payments.ts).
  return a.fee_cents;
}

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ r?: string; who?: string }> }) {
  const { r, who } = await searchParams;
  const range: Range = r === "month" || r === "year" ? r : "week";
  const { supabase, business: b, me, isOwner } = await requireBusiness();
  const team: Staff[] = isOwner ? await loadTeam(supabase, b.id, { includeInactive: true }) : [me];
  const multi = isOwner && team.filter((t) => t.active).length > 1;
  // Owners see the whole shop (or one barber); barbers see their own.
  const focus = isOwner ? team.find((t) => t.id === who) ?? null : me;
  const today = zonedParts(new Date(), b.timezone).day;
  const start = range === "week" ? weekStart(today) : range === "month" ? `${today.slice(0, 8)}01` : `${today.slice(0, 4)}-01-01`;
  const end = addDays(today, 1);
  const { data } = await supabase
    .from("appointments")
    .select("staff_id, starts_at, status, price_cents, tip_cents, deposit_cents, fee_cents, deposit_status")
    .eq("business_id", b.id)
    .in("staff_id", focus ? [focus.id] : team.map((t) => t.id))
    .in("status", ["done", "no_show", "cancelled"])
    .gte("starts_at", zonedToUtc(start, 0, b.timezone).toISOString())
    .lt("starts_at", zonedToUtc(end, 0, b.timezone).toISOString())
    .limit(5000);
  const rows = (data ?? []) as Row[];
  const done = rows.filter((a) => a.status === "done");
  const services = done.reduce((s, a) => s + a.price_cents, 0);
  const tips = done.reduce((s, a) => s + a.tip_cents, 0);
  const protectedCents = rows.filter((a) => a.status !== "done").reduce((s, a) => s + earned(a), 0);
  const total = services + tips + protectedCents;
  const noShows = rows.filter((a) => a.status === "no_show").length;

  // Daily bars for the last 7 days.
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const byDay = new Map(days.map((d) => [d, 0]));
  for (const a of rows) {
    const d = zonedParts(new Date(a.starts_at), b.timezone).day;
    if (byDay.has(d)) byDay.set(d, byDay.get(d)! + earned(a));
  }
  const max = Math.max(1, ...byDay.values());
  const label = range === "week" ? "This week" : range === "month" ? "This month" : "This year";
  const spanDays = Math.round((Date.parse(end) - Date.parse(start)) / 86400e3);

  // Per barber: what they brought in and what they owe the shop.
  const per = team
    .map((t) => {
      const mine = rows.filter((a) => a.staff_id === t.id);
      const svc = mine.filter((a) => a.status === "done").reduce((s, a) => s + a.price_cents, 0);
      const all = mine.reduce((s, a) => s + earned(a), 0);
      return { t, svc, all, cut: t.role === "owner" ? 0 : shopCut(t, svc, spanDays), n: mine.filter((a) => a.status === "done").length };
    })
    .filter((x) => x.t.active || x.all > 0);
  const cuts = per.reduce((s, x) => s + x.cut, 0);
  const mineCut = !isOwner ? per.find((x) => x.t.id === me.id)?.cut ?? 0 : 0;
  const q = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ r: range, ...(focus && isOwner ? { who: focus.id } : {}), ...extra });
    return `/app/money?${p}`;
  };

  return (
    <div className="pad">
      <h1>Money</h1>
      <div className="seg mt8" role="tablist" aria-label="Period">
        {(["week", "month", "year"] as Range[]).map((k) => (
          <Link key={k} href={q({ r: k })} className={k === range ? "on" : ""} aria-current={k === range ? "page" : undefined}>
            {k === "week" ? "Week" : k === "month" ? "Month" : "Year"}
          </Link>
        ))}
      </div>
      {multi && (
        <div className="chips team-chips mt8" aria-label="Whose money">
          <Link href={`/app/money?r=${range}`} className={`chip${!focus ? " on" : ""}`}>Whole shop</Link>
          {team.filter((t) => t.active).map((t) => (
            <Link key={t.id} href={`/app/money?r=${range}&who=${t.id}`} className={`chip${focus?.id === t.id ? " on" : ""}`}>{t.id === me.id ? "You" : firstName(t.name)}</Link>
          ))}
        </div>
      )}
      <div className="card mt16">
        <div className="mut sm">{label}, {focus || !multi ? (focus && focus.id !== me.id ? `${firstName(focus.name)}'s take-in` : "take-home") : "booked across the shop"}</div>
        <div className="big-money">{money(total)}</div>
        <div className="mut sm">{done.length} appointment{done.length === 1 ? "" : "s"} done · SideKick took $0</div>
        {!isOwner && me.pay_model !== "none" && (
          <div className="sm mt8">
            {me.pay_model === "rent" ? `Chair rent for this stretch: about ${money(mineCut)}` : `Shop's ${me.commission_pct}% commission: ${money(mineCut)}`} · <b>yours after that: {money(total - mineCut)}</b>
          </div>
        )}
      </div>
      {isOwner && multi && (
        <>
          <h2 className="mt24">By team member</h2>
          <div className="card">
            <table className="cmp money-team">
              <thead><tr><th>Who</th><th>Done</th><th>Took in</th><th>Owed to shop</th></tr></thead>
              <tbody>
                {per.map((x) => (
                  <tr key={x.t.id}>
                    <td><Link href={q({ who: x.t.id })}>{x.t.id === me.id ? "You" : x.t.name}</Link>{!x.t.active && <span className="mut sm"> (left)</span>}</td>
                    <td>{x.n}</td>
                    <td>{money(x.all)}</td>
                    <td>{x.t.role === "owner" ? "" : x.t.pay_model === "none" ? <span className="mut">Not set</span> : money(x.cut)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="sm" style={{ margin: "10px 0 0" }}><b>Shop&rsquo;s cut from the team: {money(cuts)}</b></p>
            <p className="mut sm" style={{ margin: "4px 0 0" }}>Rent is spread over the days so far. Commission is on services only; tips stay with whoever did the service. Set each person&rsquo;s split in <Link href="/app/team">Team</Link>.</p>
          </div>
        </>
      )}
      <div className="mstats mt16">
        <div className="card"><div className="mut sm">Services</div><b>{money(services)}</b></div>
        <div className="card"><div className="mut sm">Tips</div><b>{money(tips)}</b></div>
        <div className="card"><div className="mut sm">No-show protection</div><b>{money(protectedCents)}</b><div className="mut sm">{noShows} no-show{noShows === 1 ? "" : "s"}</div></div>
        <div className="card"><div className="mut sm">Average ticket</div><b>{money(done.length ? Math.round((services + tips) / done.length) : 0)}</b></div>
      </div>
      <h2 className="mt24">Last 7 days</h2>
      <div className="mbars" aria-label="Earnings by day, last 7 days">
        {days.map((d) => (
          <div key={d} className="mbar">
            <span className="v">{byDay.get(d)! ? money(byDay.get(d)!).replace(/\.00$/, "") : ""}</span>
            <span className="b" style={{ height: `${Math.round((byDay.get(d)! / max) * 100)}%` }} />
            <span className="d">{fmtDay(d, { weekday: "short" })}</span>
          </div>
        ))}
      </div>
      <Link href="/app/money/statement" className="card mt24 st-statement-link">
        <span><b>Earnings statement (PDF)</b><span className="mut sm" style={{ display: "block" }}>Month, quarter, year or any dates{isOwner && multi ? ", plus chair payouts" : ""}.</span></span>
        <span aria-hidden="true">›</span>
      </Link>
      <p className="mut sm mt16">Counts finished appointments (price plus tip) and deposits or no-show fees you kept. Card payments land in your own Stripe account.</p>
    </div>
  );
}
