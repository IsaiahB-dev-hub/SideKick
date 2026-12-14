"use client";

import { money } from "@/lib/money";

type Item = { id: string; name: string; price_cents: number; extra_min: number };

/**
 * Add-on checkboxes above the times. Ticking one reloads the times, since add-ons make the
 * appointment longer. Works as a plain form (with the Update button) if scripts are off.
 */
export function AddonPicker({ action, items, picked, keep }: { action: string; items: Item[]; picked: string[]; keep: Record<string, string> }) {
  return (
    <form method="get" action={action} className="card mt16 xts" onChange={(e) => e.currentTarget.requestSubmit()}>
      <b>Add to your service</b>
      {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {items.map((a) => (
        <label key={a.id} className="xt">
          <input type="checkbox" name="add" value={a.id} defaultChecked={picked.includes(a.id)} />
          <span>{a.name}</span>
          <em>+{money(a.price_cents)}{a.extra_min ? ` · ${a.extra_min} min` : ""}</em>
        </label>
      ))}
      <noscript><button className="btn ghost sm mt8">Update times</button></noscript>
    </form>
  );
}
