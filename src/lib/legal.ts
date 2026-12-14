// Company details used on the Terms and Privacy pages.
// TODO(launch): fill in MAILING_ADDRESS and set SUPPORT_EMAIL to a real inbox once they exist.
// Bump `updated` whenever the Terms or Privacy text changes.
export const LEGAL = {
  /** Brand name shown to people. */
  brand: "SideKick",
  /** Registered company name (Arizona LLC, approved Dec 2026). */
  legalName: "SideKick Booking LLC",
  /** Business mailing address. Empty until the LLC has one. */
  mailingAddress: "",
  /** Where people send legal and privacy requests. Empty until there's a real inbox. */
  supportEmail: "",
  instagram: "sidekickbooking",
  state: "Arizona",
  county: "Maricopa County",
  updated: "December 13, 2026",
};

/** "SideKick Booking LLC, an Arizona limited liability company", or just "SideKick" if there's no legal name. */
export function companyName() {
  return LEGAL.legalName ? `${LEGAL.legalName}, an ${LEGAL.state} limited liability company` : LEGAL.brand;
}

/** "SideKick Booking LLC · Arizona, USA" plus the mailing address once there is one. For footers. */
export function businessLine() {
  return [LEGAL.legalName || LEGAL.brand, LEGAL.mailingAddress || `${LEGAL.state}, USA`].join(" · ");
}
