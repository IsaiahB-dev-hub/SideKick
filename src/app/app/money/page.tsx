import Link from "next/link";
import type { Metadata } from "next";
import { requireBusiness } from "@/lib/data";
import { money } from "@/lib/money";
import { addDays, fmtDay, weekStart, zonedParts, zonedToUtc } from "@/lib/time";

export const metadata: Metadata = { title: "Money" };

type Row = { starts_at: string; status: string; price_cents: number; tip_cents: number; deposit_cents: number; fee_cents: number; deposit_status: string | null };
type Range = "week" | "month" | "year";

/** What the pro actually took in for one appointment. */
function earned(a: Row) {
  if (a.status === "done") return a.price_cents + a.tip_cents;
  // No-show or late cancel: kept deposit plus any no-show fee.
  const kept = a.deposit_status === "kept" ? a.deposit_cents : 0;
  return kept + a.fee_cents;
}

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const range: Range = r === "month" || r === "year" ? r : "week";
  const { supabase, business: b } = await requireBusiness();
  const today = zonedParts(new Date(), b.timezone).day;
  const start = range === "week" ? weekStart(today) : range === "month" ? `${today.slice(0, 8)}01` : `${today.slice(0, 4)}-01-01`;
  const end = addDays(today, 1);
  const { data } = await supabase
    .from("appointments")
    .select("starts_at, status, price_cents, tip_cents, deposit_cents, fee_cents, deposit_status")
    .eq("business_id", b.id)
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

  return (
    <div className="pad">
      <h1>Money</h1>
      <div className="seg mt8" role="tablist" aria-label="Period">
        {(["week", "month", "year"] as Range[]).map((k) => (
          <Link key={k} href={`/app/money?r=${k}`} className={k === range ? "on" : ""} aria-current={k === range ? "page" : undefined}>
            {k === "week" ? "Week" : k === "month" ? "Month" : "Year"}
          </Link>
        ))}
      </div>
      <div className="card mt16">
        <div className="mut sm">{label}, take-home</div>
        <div className="big-money">{money(total)}</div>
        <div className="mut sm">{done.length} appointment{done.length === 1 ? "" : "s"} done · SideKick took $0</div>
      </div>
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
      <p className="mut sm mt16">Counts finished appointments (price plus tip) and deposits or no-show fees you kept. Card payments land in your own Stripe account.</p>
    </div>
  );
}
