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

/** What a barber owes the shop for a stretch of days: rent spread over the days, or commission on services. */
export function shopCut(t: { pay_model: string; rent_cents: number; rent_period: string; commission_pct: number }, serviceCents: number, days: number) {
  if (t.pay_model === "commission") return Math.round((serviceCents * t.commission_pct) / 100);
  if (t.pay_model === "rent") return Math.round(t.rent_period === "week" ? (t.rent_cents * days) / 7 : (t.rent_cents * days * 12) / 365);
  return 0;
}
