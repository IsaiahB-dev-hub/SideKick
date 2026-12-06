"use client";

import { useActionState, useState } from "react";
import { deleteCostAction, saveCostAction, type CostResult } from "@/lib/actions/costs";
import type { Cost } from "@/lib/command-center";
import { money } from "@/lib/money";

const dollars = (c: number) => (c ? (c / 100).toFixed(c % 100 ? 2 : 0) : "");

function CostRow({ cost, onDone }: { cost?: Cost; onDone?: () => void }) {
  const [editing, setEditing] = useState(!cost);
  const [state, action, pending] = useActionState<CostResult, FormData>(async (prev, form) => {
    const r = await saveCostAction(prev, form);
    if (r.ok) {
      setEditing(false);
      onDone?.();
    }
    return r;
  }, {});

  if (cost && !editing) {
    return (
      <button type="button" className="cc-cost" onClick={() => setEditing(true)} aria-label={`Edit ${cost.name}`}>
        <span>
          <b>{cost.name}</b>
          {cost.note && <span className="mut sm">{cost.note}</span>}
        </span>
        <b className={cost.monthly_cents ? "" : "mut"}>{cost.monthly_cents ? money(cost.monthly_cents) : "$0 · tap to set"}</b>
      </button>
    );
  }
  return (
    <div className="cc-cost-edit">
      <form action={action}>
        {cost && <input type="hidden" name="id" value={cost.id} />}
        <div className="cc-cost-fields">
          <label>
            <span className="mut sm">Name</span>
            <input name="name" defaultValue={cost?.name ?? ""} maxLength={60} required placeholder="e.g. Canva" />
          </label>
          <label>
            <span className="mut sm">Per month ($)</span>
            <input name="monthly" defaultValue={dollars(cost?.monthly_cents ?? 0)} inputMode="decimal" placeholder="0" />
          </label>
        </div>
        <label>
          <span className="mut sm">Note (optional)</span>
          <input name="note" defaultValue={cost?.note ?? ""} maxLength={120} placeholder="Yearly cost? Divide by 12" />
        </label>
        {state.error && <p className="err sm">{state.error}</p>}
        <div className="row mt8">
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
          <button type="button" className="btn ghost sm" onClick={() => (cost ? setEditing(false) : onDone?.())}>Cancel</button>
          <span className="sp" />
        </div>
      </form>
      {cost && (
        <form action={deleteCostAction} className="cc-cost-del">
          <input type="hidden" name="id" value={cost.id} />
          <button className="btn warn sm">Remove</button>
        </form>
      )}
    </div>
  );
}

/** The editable list of monthly costs on the command center. */
export function AdminCosts({ costs }: { costs: Cost[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="cc-costs">
      {costs.map((c) => (
        <CostRow key={`${c.id}-${c.monthly_cents}-${c.name}-${c.note}`} cost={c} />
      ))}
      {adding ? <CostRow onDone={() => setAdding(false)} /> : (
        <button type="button" className="btn ghost sm mt8" onClick={() => setAdding(true)}>+ Add a cost</button>
      )}
    </div>
  );
}
