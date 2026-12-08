"use client";

import { useActionState } from "react";
import { saveSetupIntakeAction, type IntakeResult } from "@/lib/actions/setup-service";
import { INTAKE_FIELDS, type Intake } from "@/lib/setup-service";

/** After buying setup: the pro tells us what to load in. Can be sent again to change it. */
export function SetupIntake({ intake, sentBefore }: { intake: Intake; sentBefore: boolean }) {
  const [state, send, pending] = useActionState<IntakeResult, FormData>(saveSetupIntakeAction, {});
  return (
    <form action={send}>
      {INTAKE_FIELDS.map((f) => (
        <div key={f.id}>
          <label className="f" htmlFor={`si-${f.id}`}>{f.label}</label>
          {f.rows > 1 ? (
            <textarea id={`si-${f.id}`} name={f.id} rows={f.rows} maxLength={2000} defaultValue={intake[f.id] ?? ""} placeholder={f.hint} />
          ) : (
            <input id={`si-${f.id}`} name={f.id} maxLength={200} defaultValue={intake[f.id] ?? ""} placeholder={f.hint} />
          )}
        </div>
      ))}
      {state.error && <p className="err" role="alert">{state.error}</p>}
      {state.saved && <p className="good" role="status">Got it, thanks. We&rsquo;ll reach out to book your walkthrough call.</p>}
      <p className="sm mut" style={{ margin: "8px 0 0" }}>We&rsquo;ll never ask for your password. Skip anything you&rsquo;re not sure about, and we&rsquo;ll go over it on the call.</p>
      <button className="btn mt8" disabled={pending}>{pending ? "Sending…" : sentBefore ? "Update my answers" : "Send my info"}</button>
    </form>
  );
}
