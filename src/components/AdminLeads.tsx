"use client";

import { useState } from "react";
import { toCsv } from "@/lib/founders";

export type LeadRow = {
  id: string;
  business: string;
  handle: string | null;
  name: string;
  email: string;
  phone: string;
  joined: string; // already formatted
  founder: "founder" | "waitlist" | null;
  spot: number | null;
  claimed: string; // already formatted, or ""
  plan: string;
};

type Filter = "all" | "founder" | "waitlist" | "none";

const LABEL: Record<Filter, string> = { all: "Everyone", founder: "Founders", waitlist: "Early list", none: "Not claimed" };

/** Founders and every signup, with copy-emails and a CSV download. */
export function AdminLeads({ rows }: { rows: LeadRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [copied, setCopied] = useState(false);
  const shown = rows.filter((r) => filter === "all" || (filter === "none" ? !r.founder : r.founder === filter));
  const emails = [...new Set(shown.map((r) => r.email).filter(Boolean))];

  async function copyEmails() {
    try {
      await navigator.clipboard.writeText(emails.join(", "));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  function download() {
    const csv = toCsv([
      ["Business", "Name", "Email", "Phone", "Signed up", "Founder", "Spot", "Claimed", "Plan"],
      ...shown.map((r) => [
        r.business,
        r.name,
        r.email,
        r.phone,
        r.joined,
        r.founder === "founder" ? "Founder" : r.founder === "waitlist" ? "Early list" : "",
        r.spot ? String(r.spot) : "",
        r.claimed,
        r.plan,
      ]),
    ]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `sidekick-${filter === "all" ? "leads" : LABEL[filter].toLowerCase().replace(/\s+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <div className="row">
        {(Object.keys(LABEL) as Filter[]).map((f) => (
          <button key={f} type="button" className={`btn sm${filter === f ? "" : " ghost"}`} onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {LABEL[f]} ({rows.filter((r) => f === "all" || (f === "none" ? !r.founder : r.founder === f)).length})
          </button>
        ))}
        <span className="sp" />
        <button type="button" className="btn ghost sm" onClick={copyEmails} disabled={!emails.length}>{copied ? `Copied ${emails.length}` : `Copy ${emails.length} emails`}</button>
        <button type="button" className="btn ghost sm" onClick={download} disabled={!shown.length}>Download CSV</button>
      </div>
      <div className="card scroll-x mt8">
        <table className="cmp adm shops">
          <thead>
            <tr><th>Business</th><th>Email</th><th>Phone</th><th>Signed up</th><th>Founder</th><th>Plan</th></tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td>
                  {r.handle ? <a href={`/${r.handle}`} target="_blank" rel="noreferrer">{r.business}</a> : <span className="mut">{r.business}</span>}
                  {r.name && <div className="mut sm">{r.name}</div>}
                </td>
                <td>{r.email ? <a href={`mailto:${r.email}`}>{r.email}</a> : <span className="mut">–</span>}</td>
                <td>{r.phone ? <a href={`tel:${r.phone}`}>{r.phone}</a> : <span className="mut">–</span>}</td>
                <td>{r.joined}</td>
                <td>
                  {r.founder === "founder" ? (
                    <><span className="pill a">#{r.spot} Founder</span><div className="mut sm">{r.claimed}</div></>
                  ) : r.founder === "waitlist" ? (
                    <><span className="pill">Early list</span><div className="mut sm">{r.claimed}</div></>
                  ) : (
                    <span className="mut">No</span>
                  )}
                </td>
                <td>{r.plan}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr><td colSpan={6} className="mut">Nobody here yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
