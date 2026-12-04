export function money(cents: number) {
  const d = cents / 100;
  return d.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(d) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export type DepositPolicy = { deposit_type: "pct" | "flat"; deposit_value: number };

/** Deposit for a service price. pct: value is a percent. flat: value is cents. */
export function depositFor(priceCents: number, p: DepositPolicy) {
  if (!p.deposit_value) return 0;
  if (p.deposit_type === "pct") return Math.round((priceCents * p.deposit_value) / 100);
  return Math.min(priceCents, p.deposit_value);
}

export function dollarsToCents(v: string | number) {
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? Math.max(0, Math.round(n * 100)) : 0;
}
