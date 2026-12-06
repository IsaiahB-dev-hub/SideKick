"use client";

import { useActionState, useState } from "react";
import { STAGE_LABEL, toCsv, type FounderKind, type FounderStage } from "@/lib/founders";
import { markFounderCodeSentAction, releaseFoundingSpotAction, type AdminFounderResult } from "@/lib/actions/founders";

export type LeadRow = {
  id: string;
  business: string;
  handle: string | null;
  name: string;
  email: string;
  phone: string;
  joined: string; // already formatted
  founder: FounderKind | null;
  spot: number | null;
  claimed: string; // already formatted, or ""
  plan: string;
  businessId: string | null;
  stage: FounderStage | null;
  deadline: string; // "Dec 21", founders only
  movedUp: boolean;
  codeSent: boolean;
};

type Filter = "all" | "founder" | "late" | "waitlist" | "none";

const LABEL: Record<Filter, string> = { all: "Everyone", founder: "Founders", late: "Unpaid past deadline", waitlist: "Early list", none: "Not claimed" };

const matches = (r: LeadRow, f: Filter) =>
  f === "all" || (f === "none" ? !r.founder : f === "late" ? r.stage === "expired" : r.founder === f);

const STAGE_CLS: Record<FounderStage, string> = { claimed: "", code_sent: "", subscribed: "a", expired: "d", released: "", waitlist: "" };

/** Code sent toggle and Release spot button for one founder. */
function FounderActions({ r }: { r: LeadRow }) {
  const [codeState, markCode, codePending] = useActionState<AdminFounderResult, FormData>(markFounderCodeSentAction, {});
  const [relState, release, relPending] = useActionState<AdminFounderResult, FormData>(releaseFoundingSpotAction, {});
  const [sure, setSure] = useState(false);
  if (!r.businessId || r.founder !== "founder") return null;
  const sent = r.codeSent;
  const msg = codeState.error ?? relState.error ?? relState.note;
  return (
    <div className="fact">
      {r.stage !== "subscribed" && (
        <form action={markCode}>
          <input type="hidden" name="business" value={r.businessId} />
          <input type="hidden" name="sent" value={sent ? "0" : "1"} />
          <button className={`btn sm${sent ? " ghost" : ""}`} disabled={codePending}>{codePending ? "Saving…" : sent ? "Undo code sent" : "Mark code sent"}</button>
        </form>
      )}
      {r.stage !== "subscribed" && (
        <form action={release} onSubmit={() => setSure(false)}>
          <input type="hidden" name="business" value={r.businessId} />
          {sure ? (
            <>
              <button className="btn sm warn" disabled={relPending}>{relPending ? "Releasing…" : "Yes, release it"}</button>{" "}
              <button type="button" className="btn ghost sm" onClick={() => setSure(false)}>Keep</button>
            </>
          ) : (
            <button type="button" className={`btn sm${r.stage === "expired" ? "" : " ghost"}`} onClick={() => setSure(true)}>Release spot</button>
          )}
        </form>
      )}
      {msg && <p className={`sm ${codeState.error || relState.error ? "err" : "mut"}`} style={{ margin: "4px 0 0" }}>{msg}</p>}
    </div>
  );
}

/** Founders and every signup, with copy-emails and a CSV download. */
export function AdminLeads({ rows }: { rows: LeadRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [copied, setCopied] = useState(false);
  const shown = rows.filter((r) => matches(r, filter));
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
      ["Business", "Name", "Email", "Phone", "Signed up", "Founder", "Spot", "Claimed", "Status", "Start plan by", "Plan"],
      ...shown.map((r) => [
        r.business,
        r.name,
        r.email,
        r.phone,
        r.joined,
        r.founder === "founder" ? "Founder" : r.founder === "waitlist" ? "Early list" : r.founder === "released" ? "Released" : "",
        r.spot ? String(r.spot) : "",
        r.claimed,
        r.stage ? STAGE_LABEL[r.stage] : "",
        r.deadline,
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
            {LABEL[f]} ({rows.filter((r) => matches(r, f)).length})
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
              <tr key={r.id} className={r.stage === "expired" ? "late" : undefined}>
                <td>
                  {r.handle ? <a href={`/${r.handle}`} target="_blank" rel="noreferrer">{r.business}</a> : <span className="mut">{r.business}</span>}
                  {r.name && <div className="mut sm">{r.name}</div>}
                </td>
                <td>{r.email ? <a href={`mailto:${r.email}`}>{r.email}</a> : <span className="mut">–</span>}</td>
                <td>{r.phone ? <a href={`tel:${r.phone}`}>{r.phone}</a> : <span className="mut">–</span>}</td>
                <td>{r.joined}</td>
                <td>
                  {r.founder === "founder" ? (
                    <>
                      <span className="pill a">#{r.spot} Founder</span>{" "}
                      {r.stage && <span className={`pill ${STAGE_CLS[r.stage]}`}>{STAGE_LABEL[r.stage]}</span>}
                      <div className="mut sm">
                        Claimed {r.claimed}{r.movedUp ? " (moved up from early list)" : ""}
                        {r.stage !== "subscribed" && r.deadline && <> · start plan by {r.deadline}</>}
                        {r.stage === "expired" && r.codeSent && <> · code was sent</>}
                      </div>
                      <FounderActions r={r} />
                    </>
                  ) : r.founder === "waitlist" ? (
                    <><span className="pill">Early list</span><div className="mut sm">{r.claimed}</div></>
                  ) : r.founder === "released" ? (
                    <><span className="pill">Spot released</span><div className="mut sm">Claimed {r.claimed}</div></>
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
