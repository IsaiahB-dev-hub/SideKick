import { BackLink } from "@/components/BackLink";
import Link from "next/link";
import type { Metadata } from "next";
import { loadTeam, requireOwner } from "@/lib/data";
import { isNativeApp } from "@/lib/native-server";
import { NATIVE_NO_PURCHASE } from "@/lib/native";
import { siteUrl } from "@/lib/env";
import { money } from "@/lib/money";
import { PLANS, shopMonthly } from "@/lib/plans";
import { CopyButton } from "@/components/CopyButton";
import { SubmitButton } from "@/components/SubmitButton";
import { inviteAction, newLinkAction, paymentsModeAction, removeAction, renameAction, restoreAction, savePayAction } from "@/lib/actions/team";
import type { Staff } from "@/lib/types";

export const metadata: Metadata = { title: "Team" };

type Search = { err?: string; msg?: string; added?: string; name?: string; email?: string; restore?: string };

function splitText(t: Staff) {
  if (t.pay_model === "rent") return `Chair rent ${money(t.rent_cents)} a ${t.rent_period}`;
  if (t.pay_model === "commission") return `Shop keeps ${t.commission_pct}% of services`;
  return "No rent or commission set";
}

export default async function TeamPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, business: b } = await requireOwner();
  const inApp = await isNativeApp();
  const all = await loadTeam(supabase, b.id, { includeInactive: true });
  const team = all.filter((t) => t.active);
  const gone = all.filter((t) => !t.active);
  const shopPlan = PLANS.find((p) => p.id === "shop")!;
  const x = shopPlan.extraChair!;
  const subscribed = ["active", "trialing", "past_due"].includes(b.subscription_status);
  const onShop = b.plan === "shop" && subscribed;
  const chairs = Math.max(x.included, team.length);
  const nextAddsChair = team.length + 1 > Math.max(x.included, b.chairs);
  const yearly = b.billing_period === "yearly";
  const site = siteUrl();

  return (
    <div className="pad">
      <BackLink href="/app/setup" label="Setup" smart />
      <h1>Team</h1>
      <p className="mut sm">Everyone on your team gets their own login, calendar, services, hours, photos and booking link. Clients can pick who they book with at {site.replace(/^https?:\/\//, "")}/{b.handle}.</p>
      {sp.err && <p className="err" role="alert">{sp.err}</p>}
      {sp.msg && <p className="good" role="status">{sp.msg}</p>}

      <div className="card mt16">
        <b>Chairs on your plan</b>
        {onShop ? (
          <p className="sm" style={{ margin: "6px 0 0" }}>
            {team.length} {team.length === 1 ? "person" : "people"} on the team, so you pay for {chairs} chairs:{" "}
            <b>{yearly ? `${money((shopPlan.yearly + Math.max(0, chairs - x.included) * x.yearly) * 100)} a year` : `${money(shopMonthly(chairs) * 100)} a month`}</b>.
            <span className="mut"> {x.included} chairs are included. Each extra chair is {money(x.monthly * 100)} a month ({money(x.yearly * 100)} a year). Adding or removing someone changes this automatically, and Stripe prorates it.</span>
          </p>
        ) : (
          <>
            {inApp ? (
              <p className="sm" style={{ margin: "6px 0 0" }}>Adding team members is part of the Shop plan. {NATIVE_NO_PURCHASE}</p>
            ) : (
              <>
                <p className="sm" style={{ margin: "6px 0 0" }}>Adding team members is part of the Shop plan: {money(shopPlan.monthly! * 100)} a month with {x.included} chairs, plus {money(x.monthly * 100)} a month for each extra chair.</p>
                <Link className="btn sm mt8" href="/app/settings#plan">Start the Shop plan</Link>
              </>
            )}
          </>
        )}
      </div>

      {!onShop && team.length > 1 && (
        <p className="err mt16" role="alert">Clients can only book with you right now. Your team&rsquo;s booking pages come back when the Shop plan is on.</p>
      )}
      {onShop && team.length > Math.max(x.included, b.chairs) && (
        <p className="err mt16" role="alert">Your plan pays for {Math.max(x.included, b.chairs)} chairs but {team.length} people are on the team, so the last {team.length - Math.max(x.included, b.chairs)} can&rsquo;t be booked yet. Message us from Help and we&rsquo;ll fix your plan.</p>
      )}

      {onShop && (
        <form action={inviteAction} className="card mt16">
          <b>Add a team member</b>
          <label className="f" htmlFor="t-name">Name</label>
          <input id="t-name" name="name" required minLength={2} defaultValue={sp.name} placeholder="First and last name" />
          <label className="f" htmlFor="t-email">Email (optional)</label>
          <input id="t-email" name="email" type="email" defaultValue={sp.email} placeholder="So you remember who you sent it to" />
          {nextAddsChair && (
            <label className="check mt8">
              <input type="checkbox" name="ok_chair" value="1" required />
              <span>Add a chair to my plan ({yearly ? `${money(x.yearly * 100)} a year` : `${money(x.monthly * 100)} a month`}, prorated)</span>
            </label>
          )}
          <SubmitButton pending="Adding…">Add and get join link</SubmitButton>
          <p className="mut sm">You&rsquo;ll get a join link to text them. They start with your services and hours, and can change their own.</p>
        </form>
      )}

      <h2 className="mt24">On the team ({team.length})</h2>
      <div className="team">
        {team.map((t) => {
          const link = `${site}/${b.handle}/${t.slug}`;
          const join = t.invite_token ? `${site}/join/${t.invite_token}` : null;
          return (
            <details key={t.id} className="card mt8 member" open={sp.added === t.id}>
              <summary>
                <span className="sp">
                  <b>{t.name}</b>{t.role === "owner" && <span className="pill">Owner</span>}
                  <span className="mut sm" style={{ display: "block" }}>
                    {t.role === "owner" ? "You" : t.user_id ? "Joined" : "Hasn't joined yet"} · {splitText(t)}
                  </span>
                </span>
                <span className="mut">›</span>
              </summary>
              <div className="mt8">
                {join && (
                  <div className="note">
                    <b>Join link</b> (send it to {t.name.split(" ")[0]} by text):
                    <div className="sm" style={{ overflowWrap: "anywhere", margin: "6px 0" }}>{join}</div>
                    <div className="row" style={{ gap: 8 }}>
                      <CopyButton text={join} label="Copy join link" />
                      <form action={newLinkAction}><input type="hidden" name="id" value={t.id} /><button className="btn ghost sm">New link</button></form>
                    </div>
                  </div>
                )}
                <p className="sm">Booking link: <a href={link} target="_blank" rel="noreferrer">{link.replace(/^https?:\/\//, "")}</a></p>
                {t.role !== "owner" && (
                  <form action={savePayAction} className="mt8">
                    <input type="hidden" name="id" value={t.id} />
                    <label className="f" htmlFor={`pm-${t.id}`}>What {t.name.split(" ")[0]} pays the shop</label>
                    <select id={`pm-${t.id}`} name="pay_model" defaultValue={t.pay_model}>
                      <option value="none">Nothing tracked</option>
                      <option value="rent">Chair rent</option>
                      <option value="commission">Commission</option>
                    </select>
                    <div className="g2 mt8">
                      <div>
                        <label className="f" htmlFor={`r-${t.id}`}>Rent ($)</label>
                        <input id={`r-${t.id}`} name="rent" type="number" inputMode="decimal" min={0} step="1" defaultValue={t.rent_cents / 100 || ""} placeholder="200" />
                      </div>
                      <div>
                        <label className="f" htmlFor={`rp-${t.id}`}>Every</label>
                        <select id={`rp-${t.id}`} name="rent_period" defaultValue={t.rent_period}>
                          <option value="week">Week</option>
                          <option value="month">Month</option>
                        </select>
                      </div>
                    </div>
                    <label className="f" htmlFor={`c-${t.id}`}>Commission: shop keeps this % of services (tips stay with them)</label>
                    <input id={`c-${t.id}`} name="pct" type="number" inputMode="numeric" min={0} max={100} defaultValue={t.commission_pct || ""} placeholder="40" />
                    <button className="btn ghost sm mt8">Save split</button>
                  </form>
                )}
                <form action={renameAction} className="formrow mt16">
                  <input type="hidden" name="id" value={t.id} />
                  <input name="name" defaultValue={t.name} aria-label="Name" minLength={2} required />
                  <button className="btn ghost sm">Rename</button>
                </form>
                {t.role !== "owner" && (
                  <form action={removeAction} className="mt16">
                    <input type="hidden" name="id" value={t.id} />
                    <button className="btn warn sm">Remove from team</button>
                  </form>
                )}
              </div>
            </details>
          );
        })}
      </div>

      {team.length > 1 && (
        <form action={paymentsModeAction} className="card mt24">
          <b>Who collects deposits and no-show fees</b>
          <label className="check mt8">
            <input type="radio" name="mode" value="staff" defaultChecked={b.payments_mode !== "shop"} />
            <span><b>Each person</b>, on their own Stripe account. Best when your team rents their chair or booth.</span>
          </label>
          <label className="check mt8">
            <input type="radio" name="mode" value="shop" defaultChecked={b.payments_mode === "shop"} />
            <span><b>The shop</b>, on your Stripe account. Best when your team is on commission.</span>
          </label>
          <button className="btn ghost sm mt8">Save</button>
          <p className="mut sm">Your own bookings always use the shop&rsquo;s account. Someone on their own account takes deposits once they connect Stripe in their Setup.</p>
        </form>
      )}

      {gone.length > 0 && (
        <>
          <h2 className="mt24">Past team</h2>
          {gone.map((t) => (
            <form key={t.id} action={restoreAction} className="card mt8 row">
              <input type="hidden" name="id" value={t.id} />
              <span className="sp"><b>{t.name}</b></span>
              {(sp.restore === t.id || nextAddsChair) && onShop && (
                <label className="check sm" style={{ marginRight: 8 }}><input type="checkbox" name="ok_chair" value="1" /> Add a chair</label>
              )}
              <button className="btn ghost sm" disabled={!onShop}>Bring back</button>
            </form>
          ))}
        </>
      )}
    </div>
  );
}
