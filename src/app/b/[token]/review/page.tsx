import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { SubmitButton } from "@/components/SubmitButton";
import { bookingPath, loadByToken } from "@/lib/booking";
import { isSupabaseConfigured } from "@/lib/env";
import { canReview, REVIEW_DAYS, stars } from "@/lib/extras";
import { submitReviewAction } from "@/lib/actions/reviews";
import { createAdminClient } from "@/lib/supabase/admin";
import { firstName } from "@/lib/text";
import { fmtDay, zonedParts } from "@/lib/time";

export const metadata: Metadata = { title: "Leave a review", robots: { index: false } };

type Search = { err?: string; thanks?: string };

export default async function ReviewVisit({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Search> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!isSupabaseConfigured) notFound();
  const r = await loadByToken(token);
  if (!r) notFound();
  const { appt, pb } = r;
  const pro = firstName(pb.staff.name);
  const self = `/b/${token}`;
  const { data: existing } = await createAdminClient().from("reviews").select("rating, body").eq("appointment_id", appt.id).maybeSingle();
  const day = fmtDay(zonedParts(new Date(appt.starts_at), pb.business.timezone).day, { weekday: "long", month: "long", day: "numeric" });
  const off = pb.staff.show_reviews === false;
  const pageLink = r.canMove ? bookingPath(pb) : `/${pb.business.handle}`;

  let body: React.ReactNode;
  if (existing) {
    body = (
      <>
        <h1>{sp.thanks ? "Thanks for your review" : "You reviewed this visit"}</h1>
        <div className="card mt16">
          <div style={{ color: "var(--acc)", letterSpacing: 2 }} aria-label={`${existing.rating} out of 5 stars`}>{stars(existing.rating)}</div>
          {existing.body && <p style={{ whiteSpace: "pre-line" }}>{existing.body}</p>}
        </div>
        <p className="mut sm mt16">It shows on {pro}&rsquo;s booking page with your first name and last initial.</p>
      </>
    );
  } else if (off) {
    body = <><h1>Reviews are off</h1><p className="mut">{pro} isn&rsquo;t taking reviews on their page right now.</p></>;
  } else if (!canReview(appt)) {
    body = (
      <>
        <h1>Not ready for a review</h1>
        <p className="mut">
          {appt.status === "done"
            ? `Reviews can be left for up to ${REVIEW_DAYS} days after a visit.`
            : `You can review this visit once ${pro} marks it finished.`}
        </p>
      </>
    );
  } else {
    body = (
      <>
        <h1>How was your visit?</h1>
        <p className="mut">{appt.service_name} with {pro} · {day}</p>
        {sp.err && <p className="err" role="alert">{sp.err}</p>}
        <form action={submitReviewAction}>
          <input type="hidden" name="token" value={token} />
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="rvCo">Company</label>
            <input id="rvCo" name="company" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
          <fieldset className="rv-stars">
            <legend className="f">Your rating</legend>
            <div className="rv-row5">
              {/* Listed 5 to 1 and drawn right to left, so a picked star lights up the ones before it. */}
              {[5, 4, 3, 2, 1].map((n) => (
                <Fragment key={n}>
                  <input type="radio" id={`rv${n}`} name="rating" value={n} required />
                  <label htmlFor={`rv${n}`} title={`${n} star${n === 1 ? "" : "s"}`}>★<span className="wl-sr">{n} star{n === 1 ? "" : "s"}</span></label>
                </Fragment>
              ))}
            </div>
          </fieldset>
          <label className="f" htmlFor="rvB">Tell others about it (optional)</label>
          <textarea id="rvB" name="body" maxLength={1000} rows={5} placeholder={`What was great? Anything ${pro} could do better?`} />
          <p className="sm mut mt16">
            Your review shows on {pro}&rsquo;s booking page with your first name and last initial, the service and the month. {pro} can reply.
            By posting, you confirm it&rsquo;s your own honest experience of this visit and follows SideKick&rsquo;s <Link href="/terms">Terms</Link>.
          </p>
          <SubmitButton pending="Posting…" className="btn block mt16">Post review</SubmitButton>
        </form>
      </>
    );
  }

  return (
    <div className="app">
      <main className="pad">
        <BackLink href={self} />
        {body}
        <div className="acts">
          <Link className="btn ghost block" href={pageLink}>Back to {pb.business.business_name}</Link>
        </div>
      </main>
    </div>
  );
}
