import Link from "next/link";
import { isQuietTime } from "@/lib/nudges";

/** Shown to plans without nudges. */
export function NudgeLocked({ isOwner }: { isOwner: boolean }) {
  return (
    <div className="card mt16">
      <b>Part of the Pro, Shop and Elite plans</b> <span className="pill d">Pro</span>
      <p className="mut sm" style={{ margin: "6px 0 10px" }}>SideKick picks who to message and writes the text. You send it from your own phone in two taps.</p>
      {isOwner ? <Link className="btn sm" href="/app/settings#plan">See plans</Link> : <p className="mut sm">Ask your shop owner about the Shop plan.</p>}
    </div>
  );
}

export function NudgeMissing() {
  return <p className="err" role="alert">Run the nudges SQL update in Supabase first (supabase-update-19-client-nudges.sql), then come back here.</p>;
}

/** Texting customers has legal hours. Uses the shop's local time. */
export function QuietNote({ minutes }: { minutes: number }) {
  if (!isQuietTime(minutes)) return null;
  return <p className="err" role="note">It&rsquo;s outside 8 AM to 9 PM. Hold these until then: that&rsquo;s the window US rules set for texting customers offers.</p>;
}

export function TextingRules() {
  return (
    <details className="how mt24">
      <summary className="sm mut">Who shows up here, and texting rules</summary>
      <ul className="sm mut" style={{ paddingLeft: 20, margin: "0 0 8px" }}>
        <li>Clients show up after a visit you marked done in the last 18 months. Imported clients show up after their first visit.</li>
        <li>Anyone with an upcoming booking, or who you messaged lately, is left out.</li>
        <li>These texts come from your own number, so you&rsquo;re the sender. Text between 8 AM and 9 PM in your client&rsquo;s time zone.</li>
        <li>If someone says stop, tap &ldquo;Asked to stop&rdquo; right away and don&rsquo;t message them again.</li>
      </ul>
    </details>
  );
}
