"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { logNudgeAction, stopNudgesAction, undoNudgeAction } from "@/lib/actions/nudges";
import { fillTemplate, smsHref, type NudgeKind } from "@/lib/nudges";
import { firstName, initials } from "@/lib/text";

export type NudgeRow = {
  id: string;
  name: string;
  phone: string;
  /** "Haircut · 4 weeks ago" */
  sub: string;
  pill: string;
  hot: boolean;
  vars: Record<string, string>;
};

// The pro's own wording, kept on this device. If storage is off, edits last until they leave the page.
const memory = new Map<string, string>();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
function readSaved(key: string) {
  if (memory.has(key)) return memory.get(key)!;
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function save(key: string, v: string) {
  memory.set(key, v);
  try {
    if (v) localStorage.setItem(key, v);
    else localStorage.removeItem(key);
  } catch {}
  listeners.forEach((f) => f());
}

type State = { step: "sent" | "stopped"; nudgeId?: string; copied?: boolean };

function Row({ r, kind, template }: { r: NudgeRow; kind: NudgeKind; template: string }) {
  const [st, setSt] = useState<State | null>(null);
  const [err, setErr] = useState("");
  const body = fillTemplate(template, { ...r.vars, name: firstName(r.name) || "there" });
  const log = async (copied: boolean) => {
    setErr("");
    setSt({ step: "sent", copied });
    const res = await logNudgeAction(r.id, kind).catch(() => ({ id: undefined }));
    if (res.id) setSt({ step: "sent", copied, nudgeId: res.id });
    else setErr("Couldn't save that you messaged them, so they may show up here again.");
  };
  return (
    <div className="nudge">
      <div className="nudge-top">
        <span className="av">{initials(r.name)}</span>
        <Link className="t" href={`/app/clients/${r.id}`}>
          <b>{r.name}</b>
          <span className="mut sm">{r.sub}</span>
        </Link>
        <span className={`pill${r.hot ? " a" : ""}`}>{r.pill}</span>
      </div>
      {st?.step === "stopped" ? (
        <p className="mut sm nudge-done" role="status">Got it. {firstName(r.name)} won&rsquo;t show up here again. You can change that on their client page.</p>
      ) : st?.step === "sent" ? (
        <div className="nudge-acts" role="status">
          <span className="good sm sp">{st.copied ? "Copied. Paste it to them." : "Text opened. Tap send in Messages."}</span>
          {st.nudgeId && (
            <button
              type="button"
              className="btn ghost sm"
              onClick={async () => {
                const id = st.nudgeId!;
                const res = await undoNudgeAction(id).catch(() => ({ ok: false }));
                if (res.ok) setSt(null);
                else setErr("Couldn't undo that. Try again.");
              }}
            >
              Didn&rsquo;t send
            </button>
          )}
        </div>
      ) : (
        <div className="nudge-acts">
          {r.phone && <a className="btn sm" href={smsHref(r.phone, body)} onClick={() => void log(false)}>Text {firstName(r.name)}</a>}
          <button
            type="button"
            className="btn ghost sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(body);
              } catch {
                setErr("Couldn't copy on this device.");
                return;
              }
              await log(true);
            }}
          >
            Copy
          </button>
          <span className="sp" />
          <button
            type="button"
            className="linkish sm mut"
            onClick={async () => {
              const res = await stopNudgesAction(r.id).catch(() => ({ ok: false }));
              if (res.ok) setSt({ step: "stopped" });
              else setErr("Couldn't save that. Try again.");
            }}
          >
            Asked to stop
          </button>
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

/** Clients to message, each with a ready-made text the pro sends from their own phone. */
export function NudgeList({ kind, template, groups }: { kind: NudgeKind; template: string; groups: { title: string; rows: NudgeRow[]; more?: number }[] }) {
  const key = `sk-nudge-${kind}`;
  const saved = useSyncExternalStore(subscribe, () => readSaved(key), () => "");
  const text = saved.trim() ? saved : template;
  const sample = groups.find((g) => g.rows.length)?.rows[0];
  const preview = sample ? fillTemplate(text, { ...sample.vars, name: firstName(sample.name) || "there" }) : "";
  const words = kind === "rebook" ? "{name}, {ago}, {service} and {link}" : "{name}, {when}, {service} and {link}";
  return (
    <>
      <details className="card mt16 nudge-msg">
        <summary><span className="sp"><b>Your message</b>{sample && <span className="nudge-line">{preview}</span>}</span><span className="sm" style={{ color: "var(--acc)", fontWeight: 600 }}>See or edit</span></summary>
        {sample && <div className="note mt8 nudge-preview">{preview}</div>}
        <textarea className="sw-msg" style={{ minHeight: 170 }} value={saved || template} onChange={(e) => save(key, e.target.value)} aria-label="Message wording" />
        <p className="mut sm" style={{ margin: "6px 0 0" }}>{words} fill in by themselves. Your wording is saved on this device.</p>
        {!text.includes("{link}") && <p className="err">Your message doesn&rsquo;t have {"{link}"} in it, so clients won&rsquo;t get your booking link.</p>}
        {saved && <button type="button" className="btn ghost sm mt8" onClick={() => save(key, "")}>Use the original</button>}
      </details>
      {groups.map((g) =>
        g.rows.length ? (
          <section key={g.title}>
            <h3 className="grp">{g.title}</h3>
            <div className="card nudges">
              {g.rows.map((r) => <Row key={r.id} r={r} kind={kind} template={text} />)}
            </div>
            {!!g.more && <p className="mut sm">Plus {g.more} more. They&rsquo;ll move up as you message people.</p>}
          </section>
        ) : null,
      )}
    </>
  );
}
