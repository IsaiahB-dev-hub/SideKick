"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { claimFoundingSpotAction, type ClaimResult } from "@/lib/actions/founders";
import { FOUNDER_PRICE_BY, FOUNDING_SPOTS, type FounderStatus } from "@/lib/founders";
import { Confetti } from "./Confetti";

/** The founding-spot card on the welcome screen. Claiming sets off another round of confetti. */
export function WelcomeFounder({ status }: { status: FounderStatus }) {
  const router = useRouter();
  const [state, claim, pending] = useActionState<ClaimResult, FormData>(claimFoundingSpotAction, {});
  const claimed = FOUNDING_SPOTS - status.spotsLeft;
  const kind = status.kind ?? (state.result === "founder" || state.result === "waitlist" ? state.result : null);
  const full = !kind && (status.spotsLeft === 0 || state.result === "full");

  const celebrate = state.result === "founder" || state.result === "waitlist";
  // Pick up the new spot number from the server.
  useEffect(() => {
    if (celebrate) router.refresh();
  }, [celebrate, router]);

  return (
    <section className="wl-card wl-founder" style={{ ["--i" as string]: 2 }}>
      {celebrate && <Confetti pieces={120} />}
      <div className="wl-kicker">Founding members</div>
      {kind === "founder" ? (
        <>
          <h2>You&rsquo;re founding member{status.spot ? ` #${status.spot}` : ""}! 🏆</h2>
          <p>Your founding price is locked in for life. We&rsquo;ll send it to you before {FOUNDER_PRICE_BY}.</p>
        </>
      ) : kind === "waitlist" ? (
        <>
          <h2>You&rsquo;re on the early list</h2>
          <p>If a founding spot opens up, you&rsquo;ll hear from us first.</p>
        </>
      ) : full ? (
        <>
          <h2>Founding spots are full</h2>
          <p>Join the early list and you&rsquo;ll be first to hear if one opens up.</p>
          <form action={claim}>
            <input type="hidden" name="waitlist" value="1" />
            <button className="btn block mt8" disabled={pending}>{pending ? "Saving…" : "Join the early list"}</button>
          </form>
        </>
      ) : (
        <>
          <h2>Grab a founding spot</h2>
          <p>Only {FOUNDING_SPOTS} pros get founding pricing, locked in for life. It&rsquo;s free to claim.</p>
          <div className="wl-meter" role="img" aria-label={`${claimed} of ${FOUNDING_SPOTS} spots claimed`}>
            <span style={{ width: `${Math.max(4, (claimed / FOUNDING_SPOTS) * 100)}%` }} />
          </div>
          <p className="sm wl-left"><b>{status.spotsLeft}</b> of {FOUNDING_SPOTS} {status.spotsLeft === 1 ? "spot" : "spots"} left</p>
          <form action={claim}>
            <button className="btn block mt8" disabled={pending}>{pending ? "Claiming…" : "Claim my founding spot"}</button>
          </form>
        </>
      )}
      {state.error && <p className="sm err">{state.error}</p>}
    </section>
  );
}
