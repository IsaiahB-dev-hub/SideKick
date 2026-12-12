"use client";

import { useEffect, useState } from "react";
import { BOOKSY, booksyMonthly, PLANS, shopMonthly } from "@/lib/plans";
import { SETUP_SERVICE } from "@/lib/setup-service";
import { SetupIncludes } from "./SetupIncludes";

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** openAt / openLabel: when paid plans open. Before then the page says so (checked in the visitor's browser, so it flips on time). */
export function Pricing({ openAt = 0, openLabel = "" }: { openAt?: number; openLabel?: string }) {
  const [yearly, setYearly] = useState(false);
  const [closed, setClosed] = useState(openAt > 0);
  useEffect(() => {
    // Flips to open at the moment (or right away if the page was built before it).
    const left = openAt - Date.now();
    if (openAt <= 0 || left >= 2 ** 31 - 1) return;
    const t = setTimeout(() => setClosed(false), Math.max(0, left));
    return () => clearTimeout(t);
  }, [openAt]);
  const plans = yearly ? PLANS : PLANS.filter((p) => p.monthly !== null);
  return (
    <>
      <div className="row">
        <h2 className="sp" style={{ margin: 0 }}>Plans</h2>
        <div className="seg" role="group" aria-label="Billing period">
          <button type="button" className={yearly ? "" : "on"} aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
          <button type="button" className={yearly ? "on" : ""} aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly · 2 months free</button>
        </div>
      </div>
      {closed && openLabel && (
        <div className="card mt8" role="status">
          <b>Plans open {openLabel}.</b>
          <p className="sm mut" style={{ margin: "4px 0 0" }}>Sign up free today and set up your services, hours and booking page. Pick a plan when they open.</p>
        </div>
      )}
      <div className="tiers">
        {plans.map((p) => {
          const price = yearly ? p.yearly : p.monthly!;
          return (
            <div key={p.id} className={`card tier${p.popular ? " on" : ""}`}>
              <div className="row">
                <b style={{ fontSize: 18 }}>{p.name}</b>
                {p.popular && <span className="pill a">Most popular</span>}
              </div>
              <div className="big2">
                {usd(price)}
                <small> / {yearly ? "year" : "month"}</small>
              </div>
              {yearly && p.monthly !== null && <p className="sm" style={{ color: "var(--mint)", margin: "0 0 4px" }}>Save {usd(p.monthly * 12 - p.yearly)} a year</p>}
              {p.extraChair && (
                <p className="sm" style={{ margin: "0 0 4px" }}>
                  Includes {p.extraChair.included} chairs. +{usd(yearly ? p.extraChair.yearly : p.extraChair.monthly)}/{yearly ? "year" : "month"} per extra chair or station.
                </p>
              )}
              <p className="mut sm">{p.blurb}</p>
              <ul className="feat">{p.feats.map((f) => <li key={f}>{f}{p.soon?.includes(f) && <> <span className="pill soon">Coming soon</span></>}</li>)}</ul>
              {p.note && <p className="mut sm mt8">{p.note}</p>}
            </div>
          );
        })}
      </div>
      <p className="mut sm mt8">Prices are in US dollars, plus any sales tax that applies where you are. You&rsquo;ll see the exact tax at checkout before you pay.</p>
      <p className="mut sm mt8">Text reminders are coming soon and aren&rsquo;t part of any plan you pay for today. When they launch, if you need more texts than your plan includes, extra texts will cost a small fee, and you&rsquo;ll always see it before you&rsquo;re charged.</p>

      <div className="card mt16" id="setup">
        <div className="row">
          <b>Optional: done-for-you setup</b>
          <span className="sp" />
          <b>{usd(SETUP_SERVICE.price)} <small className="mut" style={{ fontWeight: 400 }}>one time</small></b>
        </div>
        <p className="sm mut" style={{ margin: "4px 0 0" }}>{SETUP_SERVICE.why} Add it when you pick a plan, or any time later in Settings. Included with SideKick Elite.</p>
        <SetupIncludes />
      </div>

      <div className="card mt16">
        <b>0% commission. Always.</b>
        <p className="sm mut">We never take a cut of your bookings. No booking fees, no &ldquo;new client&rdquo; cut. The price your client sees is the price they pay you. Card payments go through your own Stripe account, so Stripe&rsquo;s standard processing fees apply (those go to Stripe, not SideKick).</p>
      </div>

      <div className="card mt16">
        <b>SideKick vs Booksy, for a 7-chair shop or salon</b>
        <table className="cmp mt8">
          <thead>
            <tr><th /><th>SideKick Shop</th><th>Booksy</th></tr>
          </thead>
          <tbody>
            <tr><td>Monthly price</td><td>{usd(shopMonthly(7))}</td><td>{usd(booksyMonthly(7))}</td></tr>
            <tr><td>Cut of new clients</td><td>$0</td><td>{BOOKSY.marketplaceCut}</td></tr>
          </tbody>
        </table>
        <p className="mut sm">Booksy: ${BOOKSY.base}/month plus ${BOOKSY.perExtraStaff} per extra team member, plus tax, from Booksy&rsquo;s published US pricing page, checked {BOOKSY.checked}. Their prices can change. Booksy is a trademark of its owner. SideKick isn&rsquo;t affiliated with or endorsed by Booksy.</p>
      </div>
    </>
  );
}
