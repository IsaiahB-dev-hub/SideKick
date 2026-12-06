/** Tidies a typed promo code: trims, upper-cases, keeps letters, digits, - and _. Empty string means no code. */
export function cleanPromoCode(raw: unknown): string {
  return String(raw ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40);
}
