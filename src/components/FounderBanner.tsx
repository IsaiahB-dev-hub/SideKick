"use client";

import Link from "next/link";
import { useActionState } from "react";
import { claimFoundingSpotAction, hideFounderBannerAction, type ClaimResult } from "@/lib/actions/founders";
import { FOUNDER_PRICE_BY, FOUNDING_SPOTS, type FounderStatus } from "@/lib/founders";

/**
 * "Claim your founding spot" for shop owners. When the booking page is off,
 * the "pick a plan" note rides along here instead of showing a second banner.
 */
export function FounderBanner({ status, locked, opensOn = null }: { status: FounderStatus; locked: boolean; opensOn?: string | null }) {
  const [state, claim, pending] = useActionState<ClaimResult, FormData>(claimFoundingSpotAction, {});
  const kind = status.kind;
  const full = !kind && status.spotsLeft === 0;

  return (
    <div className="card locked founder" role="status">
      <form action={hideFounderBannerAction}>
        <button className="x" type="submit" aria-label="Hide this" title="Hide this">&times;</button>
      </form>
      {kind === "founder" ? (
        <>
          <b>You&rsquo;re founding member #{status.spot}.</b> Your founding price is locked in for life. We&rsquo;ll send it to you before {FOUNDER_PRICE_BY}.
        </>
      ) : kind === "waitlist" ? (
        <>
          <b>You&rsquo;re on the early list.</b> If a founding spot opens up, you&rsquo;ll hear from us first.
        </>
      ) : full ? (
        <>
          <b>Founding spots are full.</b> Join the early list and you&rsquo;ll be first to hear if one opens up.
          <form action={claim} className="mt8">
            <input type="hidden" name="waitlist" value="1" />
            <button className="btn sm" disabled={pending}>{pending ? "Saving…" : "Join the early list"}</button>
          </form>
        </>
      ) : (
        <>
          <b>Claim your founding spot.</b> Founding pricing for life, limited to {FOUNDING_SPOTS} pros.{" "}
          <span className="pill d">{status.spotsLeft} {status.spotsLeft === 1 ? "spot" : "spots"} left</span>
          <form action={claim} className="mt8">
            <button className="btn sm" disabled={pending}>{pending ? "Claiming…" : "Claim my spot"}</button>
          </form>
        </>
      )}
      {state.error && <p className="sm err">{state.error}</p>}
      {locked && opensOn && (
        <p className="sm mut fnote">
          Plans open {opensOn}. Set everything up now, and your booking page goes live once you pick a plan.{" "}
          <Link href="/app/settings#plan">See plans</Link>
        </p>
      )}
      {locked && !opensOn && (
        <p className="sm mut fnote">
          Your booking page is off until you pick a plan.{" "}
          <Link href="/app/settings#plan">{kind === "founder" ? "Plans" : "Pick a plan"}</Link>
        </p>
      )}
    </div>
  );
}
