import { money } from "@/lib/money";

type Item = { name: string; price: number; min?: number; desc?: string };

/**
 * One-tap starters for add-ons or products, picked for the pro's craft. Each tap adds it with a
 * typical price; the pro can change the price right after.
 */
export function QuickAdd({ items, action, kind }: { items: Item[]; action: (f: FormData) => Promise<void>; kind: "addon" | "product" }) {
  if (!items.length) return null;
  return (
    <>
      <h3 className="grp">Quick add</h3>
      <p className="sm mut" style={{ margin: "-4px 0 10px" }}>Tap to add. Prices are a starting point you can change.</p>
      <div className="qa">
        {items.map((it) => (
          <form key={it.name} action={action}>
            <input type="hidden" name="name" value={it.name} />
            <input type="hidden" name="price" value={(it.price / 100).toFixed(2)} />
            {kind === "addon" && <input type="hidden" name="extra_min" value={it.min ?? 0} />}
            {kind === "product" && <input type="hidden" name="description" value={it.desc ?? ""} />}
            <button className="qa-chip" type="submit">
              <span>+ {it.name}</span>
              <em>{it.price ? money(it.price) : "Free"}{kind === "addon" && it.min ? ` · ${it.min} min` : ""}</em>
            </button>
          </form>
        ))}
      </div>
    </>
  );
}
