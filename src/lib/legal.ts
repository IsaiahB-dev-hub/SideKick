// Company details used on the Terms and Privacy pages.
// TODO(launch): once the Arizona LLC is filed, fill in LEGAL_NAME and MAILING_ADDRESS,
// and set SUPPORT_EMAIL to a real inbox. Then bump LEGAL_UPDATED.
export const LEGAL = {
  /** Brand name shown to people. */
  brand: "SideKick",
  /** Registered company name, e.g. "SideKick Booking LLC". Empty until the LLC is filed. */
  legalName: "",
  /** Business mailing address. Empty until the LLC has one. */
  mailingAddress: "",
  /** Where people send legal and privacy requests. Empty until there's a real inbox. */
  supportEmail: "",
  instagram: "sidekickbooking",
  state: "Arizona",
  county: "Maricopa County",
  updated: "December 5, 2026",
};

/** "SideKick" or "SideKick Booking LLC (doing business as SideKick)". */
export function companyName() {
  return LEGAL.legalName ? `${LEGAL.legalName} (“${LEGAL.brand}”)` : LEGAL.brand;
}
