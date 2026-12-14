import Link from "next/link";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { SubmitButton } from "@/components/SubmitButton";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { hideReviewAction, replyReviewAction, showReviewsAction } from "@/lib/actions/reviews";
import { HIDE_REASONS, reviewStats, stars, type Review } from "@/lib/extras";

export const metadata: Metadata = { title: "Reviews" };

type Search = { saved?: string; err?: string };

const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business: b, me } = await requireBusiness();
  const { saved, err } = await searchParams;
  const { data, error } = await supabase.from("reviews").select("*").eq("staff_id", me.id).order("created_at", { ascending: false }).limit(200);
  const reviews = (data ?? []) as Review[];
  const shown = reviews.filter((r) => !r.hidden_at);
  const rs = reviewStats(shown);
  const on = me.show_reviews !== false;

  return (
    <div className="pad">
      <BackLink href="/app/setup" label="Setup" smart />
      <h1>Reviews</h1>
      <p className="mut sm">When you mark a visit done, clients who left an email get a link to review it. Only clients who actually booked and came in can leave one.</p>
      {error && <p className="err" role="alert">Run the page extras SQL update in Supabase first (supabase-update-18-page-extras.sql).</p>}
      {saved && !err && <p className="good" role="status">Saved. <Link href={myLinkPath(b, me)}>See your page ›</Link></p>}
      {err && <p className="err" role="alert">{err}</p>}

      <div className="card mt16">
        {rs.count > 0 ? (
          <p style={{ margin: 0 }}><b style={{ fontSize: 28 }}>{rs.avg.toFixed(1)}</b> <span style={{ color: "var(--acc)", letterSpacing: 2 }}>{stars(rs.avg)}</span> <span className="mut sm">{rs.count} review{rs.count === 1 ? "" : "s"}</span></p>
        ) : (
          <p className="mut" style={{ margin: 0 }}>No reviews yet. They show up here after clients review a finished visit.</p>
        )}
        <form action={showReviewsAction} className="mt16" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <input type="hidden" name="on" value={on ? "0" : "1"} />
          <span className="sm" style={{ flex: 1 }}>{on ? "Reviews show on your booking page." : "Reviews are off. Clients aren't asked, and none show on your page."}</span>
          <SubmitButton pending="Saving…" className="btn ghost sm">{on ? "Turn off" : "Turn on"}</SubmitButton>
        </form>
      </div>

      {reviews.length > 0 && (
        <div className="card mt16">
          {reviews.map((r) => (
            <div key={r.id} className={`rv-row${r.hidden_at ? " rv-hidden" : ""}`}>
              <div className="stars" aria-label={`${r.rating} out of 5 stars`}>{stars(r.rating)}</div>
              {r.body && <p style={{ whiteSpace: "pre-line" }}>{r.body}</p>}
              <p className="sm mut" style={{ margin: 0 }}>{r.author} · {r.service_name} · {when(r.created_at)}</p>
              {r.hidden_at && <p className="sm" style={{ margin: "6px 0 0" }}><b>Hidden:</b> {HIDE_REASONS.find((h) => h.value === r.hidden_reason)?.label}</p>}
              {r.reply && <p className="sm" style={{ margin: "8px 0 0", paddingLeft: 10, borderLeft: "2px solid var(--line)" }}><b>Your reply:</b> {r.reply}</p>}
              <details className="mt8">
                <summary className="sm" style={{ cursor: "pointer", color: "var(--acc)", fontWeight: 600, minHeight: 32 }}>{r.reply ? "Edit your reply" : "Reply"}</summary>
                <form action={replyReviewAction}>
                  <input type="hidden" name="id" value={r.id} />
                  <textarea name="reply" maxLength={600} rows={3} defaultValue={r.reply} placeholder="Thank them, or share how you're making it right. Keep it kind and don't share private details." aria-label="Your reply" />
                  <SubmitButton pending="Saving…" className="btn sm mt8">Save reply</SubmitButton>
                </form>
              </details>
              <form action={hideReviewAction} className="mt8" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input type="hidden" name="id" value={r.id} />
                {r.hidden_at ? (
                  <><input type="hidden" name="reason" value="show" /><button className="btn ghost sm">Show it again</button></>
                ) : (
                  <>
                    <select name="reason" defaultValue="" aria-label="Reason to hide" style={{ flex: 1, minWidth: 0 }}>
                      <option value="" disabled>Hide for a reason…</option>
                      {HIDE_REASONS.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
                    </select>
                    <button className="btn ghost sm">Hide</button>
                  </>
                )}
              </form>
            </div>
          ))}
        </div>
      )}

      <div className="card mt16">
        <b>Keeping reviews honest</b>
        <ul className="sm mut" style={{ margin: "6px 0 0", paddingLeft: 18 }}>
          <li>You can hide a review only if it&rsquo;s spam, hateful or explicit, not about your service, or shares private info. Hiding a fair review because it&rsquo;s negative breaks federal rules (FTC).</li>
          <li>Don&rsquo;t offer discounts, freebies or anything else for reviews, and don&rsquo;t write reviews for yourself or ask friends and family to.</li>
          <li>Reply calmly, and never share a client&rsquo;s health or personal details in a reply.</li>
        </ul>
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
