import "server-only";
import { loadTeam, requireBusiness } from "@/lib/data";
import { byMonth, chairReport, parsePeriod, totalsOf, type Period, type StatementRow } from "@/lib/statement";
import { addDays, zonedParts, zonedToUtc } from "@/lib/time";
import type { Staff } from "@/lib/types";

export type StatementQuery = { p?: string; m?: string; q?: string; y?: string; from?: string; to?: string; who?: string; kind?: string };

const PAGE = 1000; // Supabase caps a single read at 1,000 rows by default.

/** Everyone the signed-in person may build a statement for, the chosen period, and the rows behind it. */
export async function loadStatement(q: StatementQuery) {
  const { supabase, business: b, me, isOwner } = await requireBusiness();
  const team: Staff[] = isOwner ? await loadTeam(supabase, b.id, { includeInactive: true }) : [me];
  const today = zonedParts(new Date(), b.timezone).day;
  const period: Period = parsePeriod(q, today);
  const hasTeam = isOwner && team.length > 1;
  const canPayouts = isOwner && (b.plan === "shop" || hasTeam);
  const kind: "statement" | "payouts" = canPayouts && q.kind === "payouts" ? "payouts" : "statement";
  // Owners can pick the whole shop or one person; everyone else only gets their own numbers.
  const focus = !isOwner ? me : kind === "payouts" ? null : (team.find((t) => t.id === q.who) ?? (hasTeam ? null : me));
  const ids = focus ? [focus.id] : team.map((t) => t.id);

  const rows: StatementRow[] = [];
  for (let off = 0; ; off += PAGE) {
    const { data, error } = await supabase
      .from("appointments")
      .select("staff_id, starts_at, status, price_cents, tip_cents, deposit_cents, fee_cents, deposit_status")
      .eq("business_id", b.id)
      .in("staff_id", ids)
      .in("status", ["done", "no_show", "cancelled"])
      .gte("starts_at", zonedToUtc(period.from, 0, b.timezone).toISOString())
      .lt("starts_at", zonedToUtc(addDays(period.to, 1), 0, b.timezone).toISOString())
      .order("starts_at")
      .order("id")
      .range(off, off + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as StatementRow[]));
    if (!data || data.length < PAGE || off > 200_000) break;
  }

  const dayOf = (iso: string) => zonedParts(new Date(iso), b.timezone).day;
  const totals = totalsOf(rows);
  const months = byMonth(rows, period, dayOf);
  const chairs = canPayouts ? chairReport(rows, team, period) : null;
  return { b, me, isOwner, team, hasTeam, canPayouts, kind, focus, period, today, totals, months, chairs, rowCount: rows.length };
}
