// SideKick plans. One place for every price, so the site, Stripe and billing all agree.
// Yearly = 10x monthly (2 months free). Elite is yearly only.

export type PlanId = "solo" | "pro" | "shop" | "elite";

export type Plan = {
  id: PlanId;
  name: string;
  monthly: number | null; // dollars per month, null = not sold monthly
  yearly: number; // dollars per year
  blurb: string;
  feats: string[];
  /** Features on this plan that aren't built yet. Shown with a "Coming soon" tag. */
  soon?: string[];
  note?: string;
  popular?: boolean;
  extraChair?: { monthly: number; yearly: number; included: number };
  /** Promo codes (like FOUNDER) can't be used on this plan. */
  noPromoCodes?: boolean;
};

export const TEXTS_PER_CHAIR = 500;

export const PLANS: Plan[] = [
  {
    id: "solo",
    name: "Solo",
    monthly: 24,
    yearly: 240,
    blurb: "Everything one pro needs to stay booked.",
    feats: ["Your own booking link and QR code", "Calendar, clients and notes", "Deposits and no-show fees", "Email confirmations and appointment reminders", `Text reminders (${TEXTS_PER_CHAIR} texts a month)`],
    soon: [`Text reminders (${TEXTS_PER_CHAIR} texts a month)`],
  },
  {
    id: "pro",
    name: "Pro",
    monthly: 44,
    yearly: 440,
    blurb: "Turn Instagram and Facebook DMs into bookings.",
    feats: ["Everything in Solo", "DM auto-replies that connect to your own ManyChat account", "Comment-to-DM booking (through your ManyChat)", "Gap filler and rebooking nudges: ready-made texts you send from your phone"],
    note: "ManyChat is a separate service with its own plan. SideKick plugs into it.",
    popular: true,
  },
  {
    id: "shop",
    name: "Shop",
    monthly: 69,
    yearly: 690,
    blurb: "For a shop or salon with a team.",
    feats: ["Everything in Pro, for everyone on your team", "2 chairs or stations included", "Chair or booth rent, or commission tracking", `${TEXTS_PER_CHAIR} texts a month per chair`],
    soon: [`${TEXTS_PER_CHAIR} texts a month per chair`],
    extraChair: { monthly: 15, yearly: 150, included: 2 },
  },
  {
    id: "elite",
    name: "SideKick Elite",
    monthly: null,
    yearly: 999,
    blurb: "We set it up for you.",
    feats: ["Everything in Pro", "Done-for-you setup, including your ManyChat DM flow", "Custom booking domain (book.yourshop.com)", "Priority support"],
    soon: ["Custom booking domain (book.yourshop.com)"],
    note: "Yearly only.",
    noPromoCodes: true,
  },
];

/** Monthly price of the Shop plan for a number of chairs. */
export function shopMonthly(chairs: number) {
  const shop = PLANS.find((p) => p.id === "shop")!;
  const x = shop.extraChair!;
  return shop.monthly! + Math.max(0, chairs - x.included) * x.monthly;
}

/** Booksy's published US pricing (biz.booksy.com/en-us/pricing-plans). Re-check before changing ads, and update `checked`. */
export const BOOKSY = { base: 29.99, perExtraStaff: 20, marketplaceCut: "30% of a Boost client's first visit", checked: "Dec 6, 2026" };

export function booksyMonthly(staff: number) {
  return BOOKSY.base + Math.max(0, staff - 1) * BOOKSY.perExtraStaff;
}
