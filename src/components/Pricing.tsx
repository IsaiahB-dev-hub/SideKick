"use client";

import { useState } from "react";
import { BOOKSY, booksyMonthly, PLANS, shopMonthly } from "@/lib/plans";

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function Pricing() {
  const [yearly, setYearly] = useState(false);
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
      <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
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
      <p className="mut sm mt8">Need more texts than your plan includes? Extra texts cost a small fee, and you&rsquo;ll always see it before you&rsquo;re charged.</p>

      <div className="card mt16">
        <b>0% commission. Always.</b>
        <p className="sm mut">We never take a cut of your bookings. No booking fees, no &ldquo;new client&rdquo; cut. The price your client sees is the price they pay you.</p>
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
        <p className="mut sm">Booksy: ${BOOKSY.base}/month plus ${BOOKSY.perExtraStaff} per extra staff member, from Booksy&rsquo;s published pricing as of December 2026.</p>
      </div>
    </>
  );
}
