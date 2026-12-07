"use client";

import { useState, useTransition } from "react";
import { BackLink } from "@/components/BackLink";
import { useRouter } from "next/navigation";
import { saveSetup } from "@/lib/actions/setup";
import type { SetupInput } from "@/lib/setup-schema";
import { cleanHandle, handleProblem } from "@/lib/text";
import { CRAFTS, starterServices } from "@/lib/setup-initial";
import { DAY_LONG, DAY_SHORT, fromHHMM, toHHMM } from "@/lib/time";
import { NumberField } from "./NumberField";
import { PAY_OPTIONS, type PayOption } from "@/lib/types";

export const STEPS = ["Your business", "Services", "Hours", "Deposits"] as const;
const WEEK = [1, 2, 3, 4, 5, 6, 0];

type Props = {
  initial: SetupInput;
  siteHost: string;
  /** Set to edit one section from Setup instead of running the whole wizard. */
  editStep?: number;
};

export function SetupWizard({ initial, siteHost, editStep }: Props) {
  const router = useRouter();
  const editing = editStep !== undefined;
  const [step, setStep] = useState(editStep ?? 0);
  const [d, setD] = useState<SetupInput>(() => {
    // Use the visitor's own time zone the first time through.
    if (!editing && typeof Intl !== "undefined") {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) return { ...initial, timezone: tz };
    }
    return initial;
  });
  const [craft, setCraft] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const set = (patch: Partial<SetupInput>) => setD((x) => ({ ...x, ...patch }));

  // Picking what you do fills in starter services, unless you've already changed them.
  function pickCraft(id: string) {
    const untouched = JSON.stringify(d.services) === JSON.stringify(craft ? starterServices(craft) : initial.services);
    setCraft(id);
    if (untouched) set({ services: starterServices(id) });
  }

  function problem(): string {
    if (step === 0) {
      if (!d.pro_name.trim() || !d.business_name.trim()) return "Add your name and business name";
      return handleProblem(cleanHandle(d.handle)) ?? "";
    }
    if (step === 1) {
      const named = d.services.filter((s) => s.name.trim());
      if (!named.length) return "Add at least one service";
    }
    if (step === 2) {
      const open = Object.values(d.hours).filter(Boolean) as { open: number; close: number }[];
      if (!open.length) return "Pick at least one working day";
      if (open.some((h) => !(h.close > h.open))) return "Closing time must be after opening time";
    }
    return "";
  }

  function next() {
    const p = problem();
    if (p) return setError(p);
    setError("");
    if (!editing && step < 3) return setStep(step + 1);
    const payload: SetupInput = { ...d, handle: cleanHandle(d.handle), services: d.services.filter((s) => s.name.trim()) };
    start(async () => {
      const r = await saveSetup(payload);
      if (!r.ok) {
        setError(r.error);
        if (/link/i.test(r.error) && !editing) setStep(0);
        return;
      }
      router.push(editing ? "/app/setup?saved=1" : "/welcome");
      router.refresh();
    });
  }

  function back() {
    setError("");
    if (editing) return router.push("/app/setup");
    if (step > 0) setStep(step - 1);
  }

  const svc = (i: number, patch: Partial<SetupInput["services"][number]>) =>
    set({ services: d.services.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  return (
    <>
      <div className="wiz">
        {editing && <BackLink href="/app/setup" label="Setup" smart />}
        {!editing && (
          <>
            <div className="steps">{STEPS.map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
            <p className="mut sm" style={{ marginTop: -8 }}>Step {step + 1} of 4 · {STEPS[step]}</p>
          </>
        )}

        {step === 0 && (
          <>
            <h1 className={editing ? "" : "mt16"}>{editing ? "Your business" : "Let’s set up your SideKick"}</h1>
            {!editing && (
              <>
                <p className="mut">This becomes your booking page. Takes about two minutes.</p>
                <p className="f" id="w-craft">What do you do?</p>
                <div className="crafts" role="group" aria-labelledby="w-craft">
                  {CRAFTS.map((c) => (
                    <button key={c.id} type="button" className={craft === c.id ? "on" : ""} aria-pressed={craft === c.id} onClick={() => pickCraft(c.id)}>{c.label}</button>
                  ))}
                </div>
                <p className="mut sm">We&rsquo;ll start you with a few services you can change.</p>
              </>
            )}
            <label className="f" htmlFor="w-name">Your name</label>
            <input id="w-name" value={d.pro_name} onChange={(e) => set({ pro_name: e.target.value })} placeholder="Jordan Reed" autoComplete="name" />
            <label className="f" htmlFor="w-shop">Business or brand name</label>
            <input
              id="w-shop"
              value={d.business_name}
              onChange={(e) => {
                const business_name = e.target.value;
                const auto = !d.handle || d.handle === cleanHandle(d.business_name.replace(/\s+/g, ""));
                set({ business_name, ...(auto && !editing ? { handle: cleanHandle(business_name.replace(/\s+/g, "")) } : {}) });
              }}
              placeholder="Glow Theory Studio"
            />
            <label className="f" htmlFor="w-handle">Booking link</label>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <span className="mut" style={{ flex: "none" }}>{siteHost}/</span>
              <input id="w-handle" value={d.handle} onChange={(e) => set({ handle: cleanHandle(e.target.value) })} placeholder="glowtheory" autoCapitalize="off" autoCorrect="off" />
            </div>
            <div className="g2">
              <div>
                <label className="f" htmlFor="w-city">City</label>
                <input id="w-city" value={d.city} onChange={(e) => set({ city: e.target.value })} placeholder="Oakland, CA" />
              </div>
              <div>
                <label className="f" htmlFor="w-phone">Business phone</label>
                <input id="w-phone" type="tel" value={d.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="(510) 555-0142" />
              </div>
            </div>
            <p className="mut sm mt8">Time zone: {d.timezone.replace(/_/g, " ")}</p>
          </>
        )}

        {step === 1 && (
          <>
            <h1>What do you offer?</h1>
            <p className="mut">Change the names, prices and times to match yours. Rebook is how many weeks until SideKick nudges a client to come back. Pick &ldquo;Pay at the shop&rdquo; for any service where clients book free and pay you in person.</p>
            <div className="svhead"><span>Service</span><span>Price $</span><span>Minutes</span><span /></div>
            {d.services.map((s, i) => (
              <div key={i}>
                <div className="svrow">
                  <input value={s.name} onChange={(e) => svc(i, { name: e.target.value })} placeholder="Service name" aria-label="Service name" />
                  <NumberField decimal min={0} value={s.price} onValue={(n) => svc(i, { price: n })} aria-label="Price" />
                  <NumberField min={15} roundTo={15} emptyValue={30} value={s.duration_min} onValue={(n) => svc(i, { duration_min: n })} aria-label="Minutes" />
                  <button type="button" className="ib" onClick={() => set({ services: d.services.filter((_, j) => j !== i) })} aria-label={`Remove ${s.name || "service"}`}>×</button>
                </div>
                <div className="row sm mut" style={{ margin: "-2px 0 12px" }}>
                  <label htmlFor={`rb-${i}`}>Rebook every</label>
                  <NumberField id={`rb-${i}`} min={1} value={s.rebook_weeks} onValue={(n) => svc(i, { rebook_weeks: n })} style={{ width: 70, minHeight: 36, padding: "6px 8px" }} />
                  weeks
                </div>
                <div className="row sm mut" style={{ margin: "-6px 0 14px" }}>
                  <label htmlFor={`po-${i}`}>Client pays</label>
                  <select id={`po-${i}`} value={s.pay_option ?? "deposit"} onChange={(e) => svc(i, { pay_option: e.target.value as PayOption })} style={{ width: "auto", minHeight: 36, padding: "6px 8px" }}>
                    {PAY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>
            ))}
            <button type="button" className="btn ghost block" onClick={() => set({ services: [...d.services, { name: "", price: 40, duration_min: 45, rebook_weeks: 3 }] })}>+ Add a service</button>
          </>
        )}

        {step === 2 && (
          <>
            <h1>When do you work?</h1>
            <p className="mut">Clients only see times inside these hours.</p>
            {WEEK.map((day) => {
              const h = d.hours[String(day)];
              const setH = (v: { open: number; close: number } | null) => set({ hours: { ...d.hours, [String(day)]: v } });
              return (
                <div className="hrrow" key={day}>
                  <input type="checkbox" id={`hr-${day}`} checked={!!h} onChange={(e) => setH(e.target.checked ? { open: 540, close: 1080 } : null)} aria-label={`Open ${DAY_LONG[day]}`} />
                  <label htmlFor={`hr-${day}`}><b>{DAY_SHORT[day]}</b></label>
                  <input type="time" step={900} disabled={!h} value={toHHMM(h?.open ?? 540)} onChange={(e) => h && setH({ ...h, open: fromHHMM(e.target.value) || 0 })} aria-label={`${DAY_LONG[day]} open`} />
                  <input type="time" step={900} disabled={!h} value={toHHMM(h?.close ?? 1080)} onChange={(e) => h && setH({ ...h, close: fromHHMM(e.target.value) || 0 })} aria-label={`${DAY_LONG[day]} close`} />
                </div>
              );
            })}
            <label className="f" htmlFor="w-buf">Buffer between clients</label>
            <select id="w-buf" value={d.buffer_minutes} onChange={(e) => set({ buffer_minutes: Number(e.target.value) })}>
              {[0, 5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m ? `${m} minutes` : "No buffer"}</option>)}
            </select>
            <p className="mut sm">Time to clean up and reset. Clients never see it.</p>
          </>
        )}

        {step === 3 && (
          <>
            <h1>Protect your time</h1>
            <p className="mut">Deposits help cut down on no-shows. Clients see this policy before they book.</p>
            <label className="f" htmlFor="p-type">Deposit</label>
            <div className="g2">
              <select id="p-type" value={d.deposit_type} onChange={(e) => set({ deposit_type: e.target.value as "pct" | "flat" })}>
                <option value="pct">Percent of price</option>
                <option value="flat">Flat amount ($)</option>
              </select>
              <NumberField decimal min={0} max={d.deposit_type === "pct" ? 100 : undefined} value={d.deposit_value} onValue={(n) => set({ deposit_value: n })} aria-label="Deposit amount" />
            </div>
            <label className="f" htmlFor="p-win">Free cancel or reschedule until</label>
            <select id="p-win" value={d.cancel_window_hours} onChange={(e) => set({ cancel_window_hours: Number(e.target.value) })}>
              {[2, 6, 12, 24, 48].map((h) => <option key={h} value={h}>{h} hours before</option>)}
            </select>
            <label className="chk"><input type="checkbox" checked={d.card_on_file} onChange={(e) => set({ card_on_file: e.target.checked })} /><span>Keep a card on file for every booking</span></label>
            <label className="f" htmlFor="p-ns">No-show fee (% of service, deposit counts toward it)</label>
            <NumberField id="p-ns" min={0} max={100} value={d.no_show_pct} onValue={(n) => set({ no_show_pct: n })} />
            <label className="chk"><input type="checkbox" checked={d.auto_charge_no_show} onChange={(e) => set({ auto_charge_no_show: e.target.checked })} /><span>Charge the no-show fee automatically when I mark one</span></label>
            <p className="mut sm">To charge these, connect Stripe after setup: go to Setup, then Get paid, then Connect Stripe. Until then, bookings confirm without a deposit. Services set to &ldquo;Pay at the shop&rdquo; never take a deposit or card.</p>
          </>
        )}

        {error && <p className="err" role="alert">{error}</p>}
      </div>
      <div className="wbar fixed">
        <button type="button" className="btn ghost" onClick={back} disabled={pending || (!editing && step === 0)}>{editing ? "Cancel" : "Back"}</button>
        <button type="button" className="btn" onClick={next} disabled={pending}>{pending ? "Saving…" : editing ? "Save" : step === 3 ? "Finish" : "Next"}</button>
      </div>
    </>
  );
}
