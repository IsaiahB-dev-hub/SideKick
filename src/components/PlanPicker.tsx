"use client";

import { useState } from "react";
import { PLANS, type PlanId } from "@/lib/plans";
import { promoAllowed } from "@/lib/promo";
import { NumberField } from "./NumberField";
import { SETUP_SERVICE, setupIncluded } from "@/lib/setup-service";
import { SetupIncludes } from "./SetupIncludes";

/** Pick a plan, monthly or yearly, and chairs for Shop, then go to Stripe Checkout. */
export function PlanPicker({
  action,
  code = "",
  closedLabel = null,
  adminEarly = false,
  offerSetup = true,
}: {
  action: (f: FormData) => Promise<void>;
  code?: string;
  /** "Dec 14" while plans aren't open yet: everything can be looked at, nothing can be bought. */
  closedLabel?: string | null;
  /** Plans aren't open yet, but this is an admin who may test checkout. */
  adminEarly?: boolean;
  /** Show the optional done-for-you setup add-on (off once they've already bought it). */
  offerSetup?: boolean;
}) {
  const [plan, setPlan] = useState<PlanId>("pro");
  const [yearly, setYearly] = useState(false);
  const [chairs, setChairs] = useState(2);
  const [setup, setSetup] = useState(false);
  const p = PLANS.find((x) => x.id === plan)!;
  const period = p.monthly === null || yearly ? "yearly" : "monthly";
  const extra = p.extraChair ? Math.max(0, chairs - p.extraChair.included) : 0;
  const total =
    period === "yearly" ? p.yearly + extra * (p.extraChair?.yearly ?? 0) : (p.monthly ?? 0) + extra * (p.extraChair?.monthly ?? 0);
  return (
    <form action={action}>
      {closedLabel && (
        <p className="sm" style={{ marginTop: 0 }}>
          <b>Plans open {closedLabel}.</b> Set up your services, hours and booking page for free until then. Your booking page goes live once you pick a plan.
        </p>
      )}
      {adminEarly && <p className="sm mut" style={{ marginTop: 0 }}>Admin: plans aren&rsquo;t open to everyone yet, but you can check out to test.</p>}
      <label className="f" htmlFor="pp-plan" style={{ marginTop: 0 }}>Plan</label>
      <select id="pp-plan" name="plan" value={plan} onChange={(e) => setPlan(e.target.value as PlanId)}>
        {PLANS.map((x) => (
          <option key={x.id} value={x.id}>{x.name}</option>
        ))}
      </select>
      {p.monthly !== null && (
        <div className="seg mt8" role="group" aria-label="Billing period" style={{ display: "inline-flex" }}>
          <button type="button" className={yearly ? "" : "on"} onClick={() => setYearly(false)}>Monthly</button>
          <button type="button" className={yearly ? "on" : ""} onClick={() => setYearly(true)}>Yearly · 2 months free</button>
        </div>
      )}
      <input type="hidden" name="period" value={period} />
      {p.extraChair && (
        <>
          <label className="f" htmlFor="pp-chairs">Chairs or stations in your shop or salon</label>
          <NumberField id="pp-chairs" min={1} max={50} value={chairs} onValue={setChairs} />
          <input type="hidden" name="chairs" value={chairs} />
        </>
      )}
      {promoAllowed(plan) ? (
        <>
          <label className="f" htmlFor="pp-promo">Promo code <span style={{ fontWeight: 400 }}>(optional)</span></label>
          <input
            id="pp-promo"
            name="promo"
            defaultValue={code}
            placeholder="e.g. FOUNDER"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={40}
            style={{ textTransform: "uppercase" }}
          />
        </>
      ) : (
        <p className="sm mut mt8">Promo codes can&rsquo;t be used on {p.name}.</p>
      )}
      {offerSetup && !closedLabel && (
        setupIncluded(plan) ? (
          <p className="sm mut mt8">Done-for-you setup is included with {p.name}.</p>
        ) : (
          <div className="addon mt8">
            <label className="check">
              <input type="checkbox" name="setup" checked={setup} onChange={(e) => setSetup(e.target.checked)} />
              <span>
                <b>Add done-for-you setup</b> <span className="mut">· ${SETUP_SERVICE.price} one-time (optional)</span>
                <span className="sm mut" style={{ display: "block" }}>We load your services, page, clients and DMs for you.</span>
              </span>
            </label>
            <SetupIncludes />
          </div>
        )
      )}
      <p className="sm mt8">
        <b>${total}</b> / {period === "yearly" ? "year" : "month"}
        {extra > 0 && <span className="mut"> (includes {extra} extra chair{extra === 1 ? "" : "s"})</span>}
        {setup && offerSetup && !closedLabel && !setupIncluded(plan) && <span> + <b>${SETUP_SERVICE.price}</b> setup, one time</span>}
        {promoAllowed(plan) ? (
          <span className="mut"> before any promo code, plus sales tax where it applies. You&rsquo;ll see the final price on the next page.</span>
        ) : (
          <span className="mut">, plus sales tax where it applies. You&rsquo;ll see the final price on the next page.</span>
        )}
      </p>
      <button className="btn block" disabled={!!closedLabel}>{closedLabel ? `Plans open ${closedLabel}` : "Continue to payment"}</button>
    </form>
  );
}
