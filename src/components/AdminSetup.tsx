"use client";

import { useState } from "react";
import { setSetupStatusAction } from "@/lib/actions/setup-service";
import { INTAKE_FIELDS, SETUP_STATUS_LABEL, type Intake, type SetupStatus } from "@/lib/setup-service";

export type SetupItem = {
  id: string;
  business: string;
  handle: string;
  email: string;
  plan: string;
  amount: string; // already formatted
  status: SetupStatus;
  intake: Intake;
  intakeSent: boolean;
  when: string; // already formatted
};

type Filter = "todo" | "done" | "all";
const LABEL: Record<Filter, string> = { todo: "To do", done: "Done", all: "All" };
const todo = (s: SetupStatus) => s === "new" || s === "in_progress";
const NEXT: Partial<Record<SetupStatus, { status: SetupStatus; label: string }>> = {
  new: { status: "in_progress", label: "Start" },
  in_progress: { status: "done", label: "Mark done" },
};

/** Done-for-you setup orders on the owner dashboard. */
export function AdminSetup({ items }: { items: SetupItem[] }) {
  const [filter, setFilter] = useState<Filter>("todo");
  const match = (s: SetupStatus, f: Filter) => f === "all" || (f === "todo" ? todo(s) : !todo(s));
  const shown = items.filter((m) => match(m.status, filter));
  return (
    <>
      <div className="row">
        {(Object.keys(LABEL) as Filter[]).map((f) => (
          <button key={f} type="button" className={`btn sm${filter === f ? "" : " ghost"}`} onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {LABEL[f]} ({items.filter((m) => match(m.status, f)).length})
          </button>
        ))}
      </div>
      <div className="card sup mt8">
        {shown.map((m) => {
          const next = NEXT[m.status];
          return (
            <div key={m.id} className={`item${todo(m.status) ? "" : " done"}`}>
              <div className="row">
                <b>{m.business || m.email}</b>
                <span className={`pill${m.status === "new" ? " d" : m.status === "done" ? " a" : ""}`}>{SETUP_STATUS_LABEL[m.status]}</span>
                {m.plan && <span className="pill">{m.plan}</span>}
                <span className="sp" />
                <span className="mut sm">{m.amount} · {m.when}</span>
              </div>
              <div className="mut sm">
                {m.email && <a href={`mailto:${m.email}?subject=${encodeURIComponent("Your SideKick setup")}`}>{m.email}</a>}
                {m.handle && <> · <a href={`/${m.handle}`} target="_blank" rel="noreferrer">/{m.handle}</a></>}
              </div>
              {m.intakeSent ? (
                <dl className="sm" style={{ margin: "6px 0 0" }}>
                  {INTAKE_FIELDS.filter((f) => m.intake[f.id]).map((f) => (
                    <div key={f.id} style={{ marginBottom: 6 }}>
                      <dt className="mut">{f.label}</dt>
                      <dd className="msg" style={{ margin: 0 }}>{m.intake[f.id]}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mut sm" style={{ margin: "6px 0 0" }}>They haven&rsquo;t sent their info yet. Reach out by email or DM.</p>
              )}
              <div className="row mt8">
                {next && (
                  <form action={setSetupStatusAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="status" value={next.status} />
                    <button className="btn sm">{next.label}</button>
                  </form>
                )}
                {m.status !== "refunded" && (
                  <form action={setSetupStatusAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="status" value={m.status === "done" ? "in_progress" : "refunded"} />
                    <button className="btn sm ghost" title={m.status === "done" ? "" : "Refund it in Stripe first, then mark it here"}>{m.status === "done" ? "Open again" : "Mark refunded"}</button>
                  </form>
                )}
              </div>
            </div>
          );
        })}
        {!shown.length && <p className="mut sm" style={{ margin: 0 }}>{filter === "todo" ? "No setups waiting. You're all caught up." : "Nothing here yet."}</p>}
      </div>
    </>
  );
}
