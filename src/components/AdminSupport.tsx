"use client";

import { useState } from "react";
import { setSupportStatusAction } from "@/lib/actions/support";

export type SupportItem = {
  id: string;
  from: string;
  business: string;
  handle: string;
  email: string;
  topic: string;
  message: string;
  status: "open" | "done";
  when: string; // already formatted
};

type Filter = "open" | "done" | "all";
const LABEL: Record<Filter, string> = { open: "Open", done: "Done", all: "All" };

/** Support inbox on the owner dashboard: messages from pros, marked open or done. */
export function AdminSupport({ items }: { items: SupportItem[] }) {
  const [filter, setFilter] = useState<Filter>("open");
  const shown = items.filter((m) => filter === "all" || m.status === filter);
  return (
    <>
      <div className="row">
        {(Object.keys(LABEL) as Filter[]).map((f) => (
          <button key={f} type="button" className={`btn sm${filter === f ? "" : " ghost"}`} onClick={() => setFilter(f)} aria-pressed={filter === f}>
            {LABEL[f]} ({items.filter((m) => f === "all" || m.status === f).length})
          </button>
        ))}
      </div>
      <div className="card sup mt8">
        {shown.map((m) => (
          <div key={m.id} className={`item${m.status === "done" ? " done" : ""}`}>
            <div className="row">
              <b>{m.business}</b>
              <span className={`pill${m.status === "open" ? " d" : " a"}`}>{m.status === "open" ? "Open" : "Done"}</span>
              <span className="pill">{m.topic}</span>
              <span className="sp" />
              <span className="mut sm">{m.when}</span>
            </div>
            <div className="mut sm">
              {m.from}
              {m.email && <> · <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your SideKick message")}`}>{m.email}</a></>}
              {m.handle && <> · <a href={`/${m.handle}`} target="_blank" rel="noreferrer">/{m.handle}</a></>}
            </div>
            <p className="msg">{m.message}</p>
            <form action={setSupportStatusAction} className="mt8">
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="status" value={m.status === "open" ? "done" : "open"} />
              <button className={`btn sm${m.status === "open" ? "" : " ghost"}`}>{m.status === "open" ? "Mark done" : "Open again"}</button>
            </form>
          </div>
        ))}
        {!shown.length && <p className="mut sm" style={{ margin: 0 }}>{filter === "open" ? "No open messages. You're all caught up." : "Nothing here yet."}</p>}
      </div>
    </>
  );
}
