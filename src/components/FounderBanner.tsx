"use client";

import Link from "next/link";
import { useActionState } from "react";
import { claimFoundingSpotAction, hideFounderBannerAction, type ClaimResult } from "@/lib/actions/founders";
import { dayLabel, founderOfferShort, FOUNDING_SPOTS, type FounderStatus } from "@/lib/founders";

/**
 * "Claim your founding spot" for shop owners. When the booking page is off,
 * the "pick a plan" note rides along here instead of showing a second banner.
 */
export function FounderBanner({ status, locked, opensOn = null }: { status: FounderStatus; locked: boolean; opensOn?: string | null }) {
  const [state, claim, pending] = useActionState<ClaimResult, FormData>(claimFoundingSpotAction, {});
  const kind = status.kind;
  const full = !kind && status.spotsLeft === 0;
  const deadline = dayLabel(status.deadline);
  const pastDeadline = status.pastDeadline;
  const terms = <Link href="/terms#founders">Founder terms</Link>;

  return (
    <div className="card locked founder" role="status">
      <form action={hideFounderBannerAction}>
        <button className="x" type="submit" aria-label="Hide this" title="Hide this">&times;</button>
      </form>
      {kind === "founder" ? (
        <>
          <b>You&rsquo;re founding member #{status.spot}.</b> Your founding price is {founderOfferShort()} for as long as you stay subscribed.{" "}
          {opensOn
            ? <>Plans open {opensOn}, and we&rsquo;ll DM or email your founding code then.</>
            : status.codeSent
              ? <>Your founding code was sent by DM or email. Enter it in <Link href="/app/settings#plan">Settings, Plan</Link>. Can&rsquo;t find it? <Link href="/app/help">Message us</Link>.</>
              : <>Your founding code is on its way by DM or email.</>}{" "}
          {pastDeadline
            ? <b>Your start-by date ({deadline}) has passed. Start a plan now to keep your spot.</b>
            : <>Start a plan by <b>{deadline}</b> to keep your spot, or it goes to the next pro on the early list.</>}{" "}
          {terms}
        </>
      ) : kind === "waitlist" ? (
        <>
          <b>You&rsquo;re on the early list.</b> If a founding spot opens up, we&rsquo;ll move you up and let you know.
        </>
      ) : kind === "released" ? (
        <>
          <b>Your founding spot was released</b> because a plan wasn&rsquo;t started by the deadline. You can still pick any plan at the regular price.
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
          <b>Claim your founding spot.</b> {founderOfferShort()} for as long as you stay subscribed, for the first {FOUNDING_SPOTS} pros ready to switch.
          Start a plan by {deadline} to keep it.{" "}
          <span className="pill d">{status.spotsLeft} {status.spotsLeft === 1 ? "spot" : "spots"} left</span>{" "}
          {terms}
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
