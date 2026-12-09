"use client";

import { useActionState } from "react";
import { sendPrivacyRequestAction, type PrivacyResult } from "@/lib/actions/privacy";
import { PRIVACY_DETAILS_MAX, PRIVACY_KINDS, PRIVACY_WHO } from "@/lib/privacy-request";

/** Public form to ask SideKick to see, fix or delete someone's information. */
export function PrivacyRequestForm({ email = "", kind = "" }: { email?: string; kind?: string }) {
  const [state, send, pending] = useActionState<PrivacyResult, FormData>(sendPrivacyRequestAction, {});
  if (state.sent) {
    return (
      <div className="good" role="status">
        <b>Request received.</b> We&rsquo;ll reply by email to confirm it&rsquo;s you, then take care of it. Most requests are done
        within a few days, and always within the time the law allows.
      </div>
    );
  }
  const startKind = PRIVACY_KINDS.some((k) => k.id === kind) ? kind : "";
  return (
    <form action={send}>
      <label className="f" htmlFor="pr-kind">What would you like us to do?</label>
      <select id="pr-kind" name="kind" defaultValue={startKind} required>
        <option value="" disabled>Choose one</option>
        {PRIVACY_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
      </select>
      <label className="f" htmlFor="pr-who">Which fits you?</label>
      <select id="pr-who" name="who" defaultValue={email || kind === "account" ? "pro" : "client"}>
        {PRIVACY_WHO.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
      </select>
      <label className="f" htmlFor="pr-name">Your name</label>
      <input id="pr-name" name="name" autoComplete="name" maxLength={120} />
      <label className="f" htmlFor="pr-email">Email we can reply to</label>
      <input id="pr-email" name="email" type="email" autoComplete="email" required defaultValue={email} />
      <label className="f" htmlFor="pr-phone">Mobile number you booked with (optional)</label>
      <input id="pr-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} />
      <label className="f" htmlFor="pr-pro">Business you booked with, or your business name (optional)</label>
      <input id="pr-pro" name="pro" maxLength={160} />
      <label className="f" htmlFor="pr-details">Anything else we should know? (optional)</label>
      <textarea id="pr-details" name="details" maxLength={PRIVACY_DETAILS_MAX} />
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="pr-co">Company</label>
        <input id="pr-co" name="company" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      {state.error && <p className="err" role="alert">{state.error}</p>}
      <p className="sm mut" style={{ margin: "8px 0 0" }}>
        We use these details only to find your information and answer this request. Please don&rsquo;t include card numbers or other sensitive details.
      </p>
      <button className="btn block mt16" disabled={pending}>{pending ? "Sending…" : "Send request"}</button>
    </form>
  );
}
