import Link from "next/link";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { firstName } from "@/lib/text";
import { money } from "@/lib/money";
import { STATEMENT_DISCLAIMER, throughStripe, type PeriodKind } from "@/lib/statement";
import { loadStatement, type StatementQuery } from "@/lib/statement-server";
import { AutoSubmit } from "./AutoSubmit";

export const metadata: Metadata = { title: "Earnings statement" };

const KINDS: [PeriodKind, string][] = [
  ["month", "Month"],
  ["quarter", "Quarter"],
  ["year", "Year"],
  ["custom", "Custom"],
];

export default async function StatementPage({ searchParams }: { searchParams: Promise<StatementQuery> }) {
  const sp = await searchParams;
  const s = await loadStatement(sp);
  const { period: p, today, totals: t } = s;
  const y0 = Number(today.slice(0, 4));
  const curM = Number(today.slice(5, 7));
  const months = Array.from({ length: 24 }, (_, i) => {
    const d = new Date(Date.UTC(y0, curM - 1 - i, 1));
    const ym = d.toISOString().slice(0, 7);
    return [ym, d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })];
  });
  const curQ = Math.floor((curM - 1) / 3);
  const quarters = Array.from({ length: 8 }, (_, i) => {
    const n = y0 * 4 + curQ - i;
    const v = `${Math.floor(n / 4)}-Q${(n % 4) + 1}`;
    return [v, v.replace(/(\d{4})-(Q\d)/, "$2 $1")];
  });
  const years = Array.from({ length: 4 }, (_, i) => String(y0 - i));

  // The same picks, as a query string, for the PDF link and the period tabs.
  const base: Record<string, string> = { p: p.kind };
  if (p.kind === "month") base.m = p.from.slice(0, 7);
  if (p.kind === "quarter") base.q = `${p.from.slice(0, 4)}-Q${Math.floor((Number(p.from.slice(5, 7)) - 1) / 3) + 1}`;
  if (p.kind === "year") base.y = p.from.slice(0, 4);
  if (p.kind === "custom") Object.assign(base, { from: p.from, to: p.to });
  if (s.kind === "payouts") base.kind = "payouts";
  else if (s.isOwner && s.focus && s.hasTeam) base.who = s.focus.id;
  const qs = (extra: Record<string, string | undefined> = {}) => {
    const o = { ...base, ...extra };
    return new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
  };
  const pdf = `/app/money/statement/pdf?${qs()}`;

  return (
    <div className="pad">
      <BackLink href="/app/money" label="Money" smart />
      <h1>Earnings statement</h1>
      <p className="mut sm">A PDF summary of what you booked and got paid through SideKick. Handy for apartments, loans or your own records.</p>

      {s.canPayouts && (
        <div className="seg mt16" role="tablist" aria-label="Report">
          <Link href={`/app/money/statement?${qs({ kind: undefined, who: undefined })}`} className={s.kind === "statement" ? "on" : ""}>Earnings statement</Link>
          <Link href={`/app/money/statement?${qs({ kind: "payouts", who: undefined })}`} className={s.kind === "payouts" ? "on" : ""}>Chair payouts</Link>
        </div>
      )}

      <form className="card mt16" method="get" action="/app/money/statement">
        <AutoSubmit />
        {s.kind === "payouts" && <input type="hidden" name="kind" value="payouts" />}
        <div className="seg" role="tablist" aria-label="Period">
          {KINDS.map(([k, label]) => (
            <Link key={k} href={`/app/money/statement?${new URLSearchParams({ p: k, ...(s.kind === "payouts" ? { kind: "payouts" } : s.isOwner && s.focus && s.hasTeam ? { who: s.focus.id } : {}) })}`} className={k === p.kind ? "on" : ""} aria-current={k === p.kind ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </div>
        <input type="hidden" name="p" value={p.kind} />
        {p.kind === "month" && (
          <>
            <label className="f" htmlFor="st-m">Month</label>
            <select id="st-m" name="m" defaultValue={p.from.slice(0, 7)}>{months.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </>
        )}
        {p.kind === "quarter" && (
          <>
            <label className="f" htmlFor="st-q">Quarter</label>
            <select id="st-q" name="q" defaultValue={base.q}>{quarters.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </>
        )}
        {p.kind === "year" && (
          <>
            <label className="f" htmlFor="st-y">Year</label>
            <select id="st-y" name="y" defaultValue={base.y}>{years.map((v) => <option key={v} value={v}>{v}{v === String(y0) ? " so far" : ""}</option>)}</select>
          </>
        )}
        {p.kind === "custom" && (
          <div className="st-dates">
            <div>
              <label className="f" htmlFor="st-from">From</label>
              <input id="st-from" type="date" name="from" defaultValue={p.from} max={today} />
            </div>
            <div>
              <label className="f" htmlFor="st-to">To</label>
              <input id="st-to" type="date" name="to" defaultValue={p.to} max={today} />
            </div>
          </div>
        )}
        {s.isOwner && s.hasTeam && s.kind === "statement" && (
          <>
            <label className="f" htmlFor="st-who">Whose earnings</label>
            <select id="st-who" name="who" defaultValue={s.focus?.id ?? ""}>
              <option value="">Whole shop</option>
              {s.team.map((m) => <option key={m.id} value={m.id}>{m.id === s.me.id ? `You (${m.name})` : m.name}{!m.active ? " (left)" : ""}</option>)}
            </select>
          </>
        )}
        <button className="btn ghost sm mt16 st-show">Show numbers</button>
      </form>

      <div className="card mt16 st-preview">
        <div className="mut sm">{p.label}{s.kind === "payouts" ? ", chair payouts" : s.focus && s.isOwner && s.hasTeam ? `, ${s.focus.id === s.me.id ? "you" : firstName(s.focus.name)}` : s.hasTeam && s.kind === "statement" ? ", whole shop" : ""}</div>
        {s.kind === "payouts" && s.chairs ? (
          <>
            <div className="big-money">{money(s.chairs.sum.gross)}</div>
            <div className="mut sm">Team took in · shop&rsquo;s cut about {money(s.chairs.sum.cut)} · team&rsquo;s share about {money(s.chairs.sum.payout)}</div>
            <table className="cmp money-team mt16">
              <thead><tr><th>Who</th><th>Took in</th><th>Shop&rsquo;s cut</th><th>Their share</th></tr></thead>
              <tbody>
                {s.chairs.lines.map((l) => (
                  <tr key={l.person.id}>
                    <td>{l.person.id === s.me.id ? "You" : l.person.name}<div className="mut sm">{l.how}</div></td>
                    <td>{money(l.t.gross)}</td>
                    <td>{l.person.role === "owner" ? "" : money(l.shopCut)}</td>
                    <td>{money(l.payout)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <>
            <div className="big-money">{money(t.gross)}</div>
            <div className="mut sm">{t.done} done · {t.noShows} no-show{t.noShows === 1 ? "" : "s"} · {t.cancelled} cancelled</div>
            <dl className="st-lines mt16">
              <dt>Services</dt><dd>{money(t.services)}</dd>
              <dt>Tips</dt><dd>{money(t.tips)}</dd>
              <dt>No-show protection</dt><dd>{money(t.protection)}</dd>
              <dt className="mut">Card through Stripe</dt><dd className="mut">{money(throughStripe(t))}</dd>
              <dt className="mut">Paid at the shop (marked done)</dt><dd className="mut">{money(t.paidInPerson)}</dd>
            </dl>
          </>
        )}
        {s.rowCount === 0 && <p className="mut sm mt8">Nothing finished in this period yet. The PDF will show zeros.</p>}
        <div className="st-actions mt16">
          <a className="btn" href={pdf} download>Download PDF</a>
          <a className="btn ghost" href={`${pdf}&view=1`} target="_blank" rel="noopener">Open</a>
        </div>
      </div>

      <div className="card mt16 st-note">
        <b className="sm">What this is (and isn&rsquo;t)</b>
        <ul className="sm mut">
          {STATEMENT_DISCLAIMER.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="sm mut" style={{ margin: 0 }}>Need proof a landlord or lender can check? Download payout reports from your Stripe dashboard, or use bank statements or tax returns.</p>
      </div>
    </div>
  );
}
