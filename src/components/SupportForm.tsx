"use client";

import { useActionState, useState } from "react";
import { sendSupportMessageAction, type SupportResult } from "@/lib/actions/support";
import { SUPPORT_MAX, SUPPORT_TOPICS } from "@/lib/support";

/** "Send us a message": topic + message. The pro's email and business are added on the server. */
export function SupportForm({ email }: { email: string }) {
  const [round, setRound] = useState(0);
  return <OneMessage key={round} email={email} onAgain={() => setRound((r) => r + 1)} />;
}

function OneMessage({ email, onAgain }: { email: string; onAgain: () => void }) {
  const [state, send, pending] = useActionState<SupportResult, FormData>(sendSupportMessageAction, {});

  if (state.sent) {
    return (
      <div className="good" role="status">
        <b>Message sent.</b> We&rsquo;ll get back to you at {email || "your email"}, usually within a day.{" "}
        <button type="button" className="linkish" onClick={onAgain}>Send another</button>
      </div>
    );
  }
  return (
    <form action={send}>
      <label className="f" htmlFor="sup-topic">What&rsquo;s it about?</label>
      <select id="sup-topic" name="topic" defaultValue="question">
        {SUPPORT_TOPICS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      <label className="f" htmlFor="sup-msg">Your message</label>
      <textarea id="sup-msg" name="message" required minLength={3} maxLength={SUPPORT_MAX} placeholder="Tell us what's going on. If something broke, say what you tapped and what you saw." />
      {state.error && <p className="err" role="alert">{state.error}</p>}
      <p className="sm mut" style={{ margin: "8px 0 0" }}>We&rsquo;ll reply to {email || "the email you sign in with"}. Your business name comes along so we know who you are.</p>
      <button className="btn mt8" disabled={pending}>{pending ? "Sending…" : "Send message"}</button>
    </form>
  );
}
