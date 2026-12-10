import type { PublicBusiness } from "./booking";
import type { Business, Service, Staff } from "./types";
import type { Photo } from "./photos";

/**
 * Sample booking pages, one per craft, for the homepage "see your page" buttons.
 * Every business, person and price here is made up. Photos are free stock photos from Unsplash
 * (Unsplash License: free for commercial use, no permission needed). Credits are in PHOTO_CREDITS below.
 */

export type DemoPhoto = { id: string; caption: string; by: string; service?: number };

export type DemoPage = {
  slug: string;
  label: string;
  /** One pro of this craft, e.g. "nail tech". */
  one: string;
  business: string;
  pro: string;
  city: string;
  layout: "signature" | "lookbook";
  accent: string;
  tagline: string;
  bio: string;
  locationNote: string;
  goodToKnow: string[];
  deposit: { type: "flat" | "pct"; value: number };
  cancelHours: number;
  noShowPct: number;
  /** Weekday (0 = Sun) → [open, close] in minutes. */
  hours: Record<number, [number, number] | null>;
  cover: DemoPhoto;
  /** First photo is the card picture on the homepage. */
  photos: DemoPhoto[];
  services: { name: string; min: number; price: number; desc?: string; cat?: string; shop?: boolean }[];
  /** Sample "next openings" (minutes after midnight). */
  times: number[];
};

const H = (h: number, m = 0) => h * 60 + m;
const week = (open: number, close: number, closed: number[], sat?: [number, number]) =>
  Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, closed.includes(d) ? null : d === 6 && sat ? sat : [open, close]])) as DemoPage["hours"];

export const DEMO_PAGES: DemoPage[] = [
  {
    slug: "barber",
    label: "Barbers",
    one: "barber",
    business: "Dre Cuts",
    pro: "Dre",
    city: "Phoenix, AZ",
    layout: "signature",
    accent: "brand",
    tagline: "Barber · Fades, tapers and beard work",
    bio: "Sharp, clean cuts with a quick consult every time. You walk out looking right and knowing how to keep it that way between visits.",
    locationNote: "Northside, Chair 3",
    goodToKnow: ["Running 10+ minutes late may mean a shorter cut or a new time.", "Book a separate spot for anyone else getting a cut."],
    deposit: { type: "flat", value: 1000 },
    cancelHours: 12,
    noShowPct: 50,
    hours: week(H(10), H(19), [0], [H(8), H(16)]),
    cover: { id: "photo-1585747860715-2ba37e788b70", caption: "", by: "Nathon Oski" },
    photos: [
      { id: "photo-1599351431202-1e0f0137899a", caption: "Razor detail", by: "Agustin Fernandez", service: 1 },
      { id: "photo-1647140655214-e4a2d914971f", caption: "Scissor cut", by: "Nate Johnston", service: 0 },
      { id: "photo-1621605815971-fbc98d665033", caption: "The kit", by: "Andrea Donato" },
      { id: "photo-1657105052497-f996284ffff8", caption: "Texture work", by: "Gulom Nazarov", service: 0 },
      { id: "photo-1783908688260-0c47404926f3", caption: "Taper", by: "Peter Vimalis", service: 2 },
      { id: "photo-1621645582931-d1d3e6564943", caption: "The chair", by: "Joshua Lawrence" },
    ],
    services: [
      { name: "Signature cut", min: 45, price: 4000, desc: "Consult, cut, lineup and style", cat: "Cuts" },
      { name: "Skin fade", min: 50, price: 4500, desc: "Fade with a clean lineup", cat: "Cuts" },
      { name: "Taper", min: 40, price: 3500, cat: "Cuts" },
      { name: "Kids cut (12 and under)", min: 30, price: 2500, cat: "Cuts" },
      { name: "Cut + beard", min: 60, price: 5500, desc: "Full cut plus beard shape and hot towel", cat: "Beard" },
      { name: "Beard sculpt", min: 30, price: 2500, desc: "Shape, lineup and hot towel", cat: "Beard", shop: true },
    ],
    times: [H(10), H(11, 30), H(13), H(14, 15), H(16, 30), H(17, 45)],
  },
  {
    slug: "stylist",
    label: "Stylists",
    one: "stylist",
    business: "Studio Jordan",
    pro: "Jordan",
    city: "Scottsdale, AZ",
    layout: "lookbook",
    accent: "gold",
    tagline: "Hair stylist · Cuts, color and blowouts",
    bio: "Lived-in color and cuts that grow out well. Every appointment starts with a real conversation about your hair and your routine.",
    locationNote: "Private suite",
    goodToKnow: ["Color appointments start with a quick strand test for new clients.", "Come with dry, brushed-out hair if you can."],
    deposit: { type: "pct", value: 25 },
    cancelHours: 48,
    noShowPct: 50,
    hours: week(H(9), H(18), [0, 1], [H(9), H(15)]),
    cover: { id: "photo-1580618672591-eb180b1a973f", caption: "Round-brush blowout", by: "Adam Winger" },
    photos: [
      { id: "photo-1580618672591-eb180b1a973f", caption: "Blowout", by: "Adam Winger", service: 2 },
      { id: "photo-1634449571010-02389ed0f9b0", caption: "Precision cut", by: "Lindsay Cash", service: 0 },
      { id: "photo-1774660810725-fb04e002003d", caption: "Event updo", by: "Alexander Mass", service: 4 },
      { id: "photo-1595475884562-073c30d45670", caption: "Tools of the trade", by: "Adam Winger" },
      { id: "photo-1560869713-7d0a29430803", caption: "Curl set", by: "Baylee Gramling", service: 2 },
      { id: "photo-1600948836101-f9ffda59d250", caption: "The studio", by: "Greg Trowman" },
    ],
    services: [
      { name: "Cut + style", min: 60, price: 7500, desc: "Wash, cut and finish", cat: "Cuts" },
      { name: "Short cut", min: 45, price: 5500, cat: "Cuts" },
      { name: "Blowout", min: 45, price: 5000, desc: "Wash and round-brush blowout", cat: "Styling" },
      { name: "All-over color", min: 120, price: 14000, desc: "Root to ends, includes a gloss", cat: "Color" },
      { name: "Updo or event style", min: 75, price: 9500, cat: "Styling" },
      { name: "Gloss refresh", min: 45, price: 6000, cat: "Color" },
    ],
    times: [H(9, 30), H(11), H(13, 30), H(15)],
  },
  {
    slug: "braider",
    label: "Braiders",
    one: "braider",
    business: "Amari Braids",
    pro: "Amari",
    city: "Mesa, AZ",
    layout: "lookbook",
    accent: "plum",
    tagline: "Braider · Knotless, cornrows and locs",
    bio: "Neat parts, light tension and styles that last. Hair is included on most styles, so you just show up.",
    locationNote: "Home studio",
    goodToKnow: ["Hair is included unless the service says otherwise.", "Please come with hair washed, detangled and blown out."],
    deposit: { type: "flat", value: 3000 },
    cancelHours: 48,
    noShowPct: 0,
    hours: week(H(8), H(18), [0, 2]),
    cover: { id: "photo-1759756655332-d66200497312", caption: "Long braids", by: "Malama Mushitu" },
    photos: [
      { id: "photo-1759756655332-d66200497312", caption: "Knotless, waist length", by: "Malama Mushitu", service: 0 },
      { id: "photo-1763048208932-cbe149724374", caption: "In the chair", by: "Tosan Dudun", service: 1 },
      { id: "photo-1673470907547-1c0c6a996095", caption: "Cornrows", by: "Ben Iwara", service: 2 },
      { id: "photo-1592328906746-0a3ca0bde253", caption: "Braid detail", by: "Gift Habeshaw", service: 0 },
      { id: "photo-1594254773847-9fce26e950bc", caption: "Pattern work", by: "Alex Robinson", service: 2 },
    ],
    services: [
      { name: "Knotless braids, medium", min: 300, price: 22000, desc: "Mid-back length, hair included", cat: "Braids" },
      { name: "Boho knotless", min: 330, price: 26000, desc: "With curly pieces, hair included", cat: "Braids" },
      { name: "Cornrows, straight back", min: 90, price: 8000, cat: "Cornrows" },
      { name: "Stitch braids (6 to 8)", min: 120, price: 10000, cat: "Cornrows" },
      { name: "Loc retwist", min: 120, price: 9000, cat: "Locs" },
      { name: "Takedown", min: 90, price: 5000, cat: "Add-ons", shop: true },
    ],
    times: [H(8), H(9), H(13)],
  },
  {
    slug: "nails",
    label: "Nail techs",
    one: "nail tech",
    business: "Nails by Rae",
    pro: "Rae",
    city: "Tempe, AZ",
    layout: "signature",
    accent: "rose",
    tagline: "Nail tech · Gel-X, structured gel and hand-painted art",
    bio: "Clean, long-lasting sets. Every appointment starts with proper prep so your nails hold up for 3 to 4 weeks.",
    locationNote: "Studio suite 12",
    goodToKnow: ["Come with bare nails or add a removal.", "Running 15+ minutes late may mean simpler art or a new time."],
    deposit: { type: "flat", value: 2000 },
    cancelHours: 24,
    noShowPct: 50,
    hours: week(H(9), H(18), [0, 1], [H(9), H(14)]),
    cover: { id: "photo-1632345031435-8727f6897d53", caption: "", by: "Giorgio Trovato" },
    photos: [
      { id: "photo-1604654894610-df63bc536371", caption: "Tortoiseshell art", by: "Bryony Elena", service: 3 },
      { id: "photo-1610992015762-45dca7fa3a85", caption: "Soft pink gel", by: "Chelson Tamares", service: 2 },
      { id: "photo-1762373349045-c2decd4ec3f3", caption: "Classic french", by: "Anna Meshkov", service: 0 },
      { id: "photo-1607779097040-26e80aa78e66", caption: "Glitter fade", by: "Patrícia Hellinger", service: 0 },
      { id: "photo-1630843599725-32ead7671867", caption: "Milky white", by: "Ellie Eshaghi", service: 1 },
      { id: "photo-1777287216954-2b4b22bb6bf2", caption: "Chrome stiletto", by: "de Aura", service: 4 },
    ],
    services: [
      { name: "Gel-X full set", min: 105, price: 8500, desc: "Shaping, prep and one solid color", cat: "Gel-X" },
      { name: "Gel-X fill", min: 75, price: 6500, desc: "Up to 3 weeks of growth", cat: "Gel-X" },
      { name: "Structured gel manicure", min: 75, price: 6000, desc: "Builder gel on your own nails", cat: "Natural nails" },
      { name: "Hand-painted art", min: 20, price: 1500, desc: "Per set, simple to detailed", cat: "Add-ons" },
      { name: "Chrome or cat-eye finish", min: 10, price: 1000, cat: "Add-ons" },
      { name: "Classic manicure", min: 45, price: 3500, cat: "Natural nails" },
    ],
    times: [H(10, 30), H(12), H(14), H(15, 30)],
  },
  {
    slug: "lash-brow",
    label: "Lash & brow",
    one: "lash & brow artist",
    business: "Sky Lash Studio",
    pro: "Sky",
    city: "Chandler, AZ",
    layout: "signature",
    accent: "ink",
    tagline: "Lash & brow artist · Classic, hybrid and volume",
    bio: "Custom lash maps for your eye shape and lifestyle. Light, comfortable sets that look like you, just more awake.",
    locationNote: "Lash suite",
    goodToKnow: ["Come with clean, makeup-free lashes.", "Fills need at least 40% of lashes still on, or book a full set."],
    deposit: { type: "flat", value: 2500 },
    cancelHours: 24,
    noShowPct: 50,
    hours: week(H(9), H(19), [0], [H(9), H(15)]),
    cover: { id: "photo-1770999086860-143f54adf01b", caption: "", by: "Jessica Donnelly" },
    photos: [
      { id: "photo-1589710751893-f9a6770ad71b", caption: "Full set in progress", by: "Hayley Kim Studios", service: 0 },
      { id: "photo-1639629509821-c54cdd984227", caption: "Hybrid set", by: "Milky Way Lashes", service: 1 },
      { id: "photo-1770999086860-143f54adf01b", caption: "Fans, ready to go", by: "Jessica Donnelly", service: 2 },
      { id: "photo-1772236617396-2f8460293c07", caption: "Lash fill", by: "Cipriano Bala", service: 3 },
      { id: "photo-1674049406179-d7bf2c263e71", caption: "Brow shaping", by: "Bermix Studio", service: 4 },
    ],
    services: [
      { name: "Classic full set", min: 120, price: 15000, desc: "One extension per natural lash", cat: "Lashes" },
      { name: "Hybrid full set", min: 135, price: 17500, desc: "Mix of classic and light volume", cat: "Lashes" },
      { name: "Volume full set", min: 150, price: 20000, cat: "Lashes" },
      { name: "Fill (2 to 3 weeks)", min: 75, price: 7500, cat: "Lashes" },
      { name: "Brow shape + tint", min: 45, price: 5000, cat: "Brows" },
      { name: "Lash lift + tint", min: 60, price: 8500, cat: "Brows" },
    ],
    times: [H(9), H(11, 30), H(16)],
  },
  {
    slug: "esthetician",
    label: "Estheticians",
    one: "esthetician",
    business: "Quinn Skin Studio",
    pro: "Quinn",
    city: "Phoenix, AZ",
    layout: "lookbook",
    accent: "sage",
    tagline: "Esthetician · Facials, peels and skin plans",
    bio: "Facials built around your skin that day, not a script. You leave with a simple routine you will actually keep.",
    locationNote: "Treatment room 2",
    goodToKnow: ["Skip retinol and exfoliants for 3 days before a peel.", "First visit? Book a custom facial so we can map your skin."],
    deposit: { type: "pct", value: 20 },
    cancelHours: 24,
    noShowPct: 50,
    hours: week(H(10), H(18), [0, 1]),
    cover: { id: "photo-1570172619644-dfd03ed5d881", caption: "Mask treatment", by: "Rosa Rafael" },
    photos: [
      { id: "photo-1570172619644-dfd03ed5d881", caption: "Hydrating mask", by: "Rosa Rafael", service: 0 },
      { id: "photo-1761718209835-c8586b7dcac0", caption: "Brush-on treatment", by: "kimia kazemi", service: 1 },
      { id: "photo-1608571423902-eed4a5ad8108", caption: "Take-home serum", by: "Kadarius Seegars" },
      { id: "photo-1761718209708-9ab9ba1c7252", caption: "Deep cleanse", by: "kimia kazemi", service: 2 },
      { id: "photo-1785581778868-79100f7fe56c", caption: "The routine", by: "Henry Davidson" },
    ],
    services: [
      { name: "Custom facial", min: 60, price: 9500, desc: "Cleanse, exfoliate, extractions, mask", cat: "Facials" },
      { name: "Express facial", min: 30, price: 5500, cat: "Facials" },
      { name: "Deep-cleanse facial", min: 75, price: 11500, desc: "Extra time for extractions", cat: "Facials" },
      { name: "Light chemical peel", min: 45, price: 12000, cat: "Peels" },
      { name: "Dermaplaning add-on", min: 15, price: 3000, cat: "Add-ons" },
      { name: "Skin consult", min: 20, price: 0, cat: "Add-ons", shop: true },
    ],
    times: [H(10), H(12, 30), H(14), H(16, 30)],
  },
  {
    slug: "tattoo",
    label: "Tattoo artists",
    one: "tattoo artist",
    business: "Rowan Ink",
    pro: "Rowan",
    city: "Tucson, AZ",
    layout: "signature",
    accent: "ocean",
    tagline: "Tattoo artist · Fine line and blackwork",
    bio: "Custom fine line and blackwork. Send your idea, and we plan size and placement together before your session.",
    locationNote: "Private studio",
    goodToKnow: ["Deposits go toward your final session.", "Eat beforehand and bring a valid ID. 18+ only."],
    deposit: { type: "flat", value: 10000 },
    cancelHours: 72,
    noShowPct: 0,
    hours: week(H(12), H(20), [0, 1, 2]),
    cover: { id: "photo-1565058379802-bbe93b2f703a", caption: "", by: "Lucas Lenzi" },
    photos: [
      { id: "photo-1568515045052-f9a854d70bfd", caption: "Linework", by: "Allef Vinicius", service: 0 },
      { id: "photo-1769605767701-6e5a680ef685", caption: "Forearm piece", by: "Bradley Andrews", service: 1 },
      { id: "photo-1775135981378-4e7c1767436d", caption: "In session", by: "Haberdoedas", service: 2 },
      { id: "photo-1769485016772-c5a4234a6be3", caption: "Flash wall", by: "Galih Jelih", service: 3 },
      { id: "photo-1564426622559-5af68da63b96", caption: "Shading", by: "Collins Lesulie", service: 2 },
      { id: "photo-1516008684536-605574d804ce", caption: "Open late", by: "Sherman Yang" },
    ],
    services: [
      { name: "Small fine line (up to 3 in)", min: 60, price: 15000, desc: "Price varies by detail", cat: "Tattoos" },
      { name: "Medium piece", min: 180, price: 40000, desc: "Palm-sized, custom design", cat: "Tattoos" },
      { name: "Half-day session", min: 240, price: 60000, cat: "Sessions" },
      { name: "Flash piece", min: 90, price: 20000, desc: "Pick from the current flash sheet", cat: "Tattoos" },
      { name: "Design consult", min: 30, price: 0, cat: "Sessions", shop: true },
      { name: "Touch-up (my work)", min: 30, price: 0, cat: "Sessions", shop: true },
    ],
    times: [H(12), H(15), H(17, 30)],
  },
  {
    slug: "massage",
    label: "Massage",
    one: "massage therapist",
    business: "Avery Bodywork",
    pro: "Avery",
    city: "Gilbert, AZ",
    layout: "lookbook",
    accent: "brand",
    tagline: "Massage therapist · Deep tissue, sports and relaxation",
    bio: "Pressure that matches what your body needs that day. Tell me what hurts and we will work on it, start to finish.",
    locationNote: "Treatment room",
    goodToKnow: ["Arrive 5 minutes early to go over any injuries.", "Session time includes a short check-in."],
    deposit: { type: "pct", value: 20 },
    cancelHours: 24,
    noShowPct: 50,
    hours: week(H(9), H(19), [0], [H(9), H(15)]),
    cover: { id: "photo-1600334089648-b0d9d3028eb2", caption: "Hot stone", by: "engin akyurt" },
    photos: [
      { id: "photo-1600334089648-b0d9d3028eb2", caption: "Hot stone", by: "engin akyurt", service: 2 },
      { id: "photo-1745327883508-b6cd32e5dde5", caption: "Back work", by: "Jakub Klucký", service: 0 },
      { id: "photo-1757689314932-bec6e9c39e51", caption: "Forearm release", by: "Stephen Olmo", service: 1 },
      { id: "photo-1620733723572-11c53f73a416", caption: "The room", by: "Mediamodifier" },
      { id: "photo-1775133262667-316bd4d9e5b5", caption: "Herbal compress", by: "Charanjeet Dhiman", service: 4 },
      { id: "photo-1515377905703-c4788e51af15", caption: "Warm oils", by: "Christin Hume" },
    ],
    services: [
      { name: "Deep tissue, 60 min", min: 60, price: 9500, cat: "Massage" },
      { name: "Sports massage, 60 min", min: 60, price: 10000, desc: "Focused work for training and recovery", cat: "Massage" },
      { name: "Hot stone, 90 min", min: 90, price: 13500, cat: "Massage" },
      { name: "Relaxation, 90 min", min: 90, price: 12500, cat: "Massage" },
      { name: "Herbal compress add-on", min: 15, price: 2000, cat: "Add-ons" },
      { name: "Deep tissue, 90 min", min: 90, price: 13500, cat: "Massage" },
    ],
    times: [H(9), H(10, 30), H(13), H(15, 30), H(17)],
  },
];

export const demoPage = (slug: string) => DEMO_PAGES.find((d) => d.slug === slug) ?? null;

/** Image address for a sample photo id, sized for phones. */
export function demoPhotoSrc(id: string, w = 1000) {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
}

/** Builds the same data a real booking page gets, so the sample uses the real page design. */
export function demoBusiness(d: DemoPage): PublicBusiness {
  const id = `demo-${d.slug}`;
  const business = {
    id,
    owner_id: id,
    pro_name: d.pro,
    business_name: d.business,
    handle: id,
    city: d.city,
    phone: "",
    timezone: "America/Phoenix",
    buffer_minutes: 0,
    deposit_type: d.deposit.type,
    deposit_value: d.deposit.value,
    cancel_window_hours: d.cancelHours,
    card_on_file: true,
    no_show_pct: d.noShowPct,
    auto_charge_no_show: false,
    plan: "solo",
    chairs: 1,
    billing_period: "monthly",
    stripe_account_id: null,
    stripe_payments_status: "active",
    stripe_subscription_id: null,
    subscription_status: "active",
    onboarded_at: "2026-12-01T00:00:00Z",
    avatar_path: null,
    payments_mode: "staff",
  } satisfies Business;
  const staff: Staff = {
    id: `${id}-pro`,
    business_id: id,
    user_id: null,
    role: "owner",
    name: d.pro,
    slug: d.slug,
    email: "",
    avatar_path: null,
    invite_token: null,
    joined_at: null,
    active: true,
    sort: 0,
    stripe_account_id: null,
    stripe_payments_status: "active",
    pay_model: "none",
    rent_cents: 0,
    rent_period: "month",
    commission_pct: 0,
    created_at: "2026-12-01T00:00:00Z",
    page_layout: d.layout,
    page_theme: "light",
    page_accent: d.accent,
    cover_path: d.cover.id,
    tagline: d.tagline,
    bio: d.bio,
    location_note: d.locationNote,
    instagram: "",
    tiktok: "",
    website: "",
    good_to_know: d.goodToKnow.join("\n"),
  };
  const services: Service[] = d.services.map((s, i) => ({
    id: `${id}-s${i}`,
    business_id: id,
    staff_id: staff.id,
    name: s.name,
    price_cents: s.price,
    duration_min: s.min,
    rebook_weeks: 0,
    active: true,
    sort: i,
    pay_option: s.shop ? "shop" : "deposit",
    description: s.desc ?? "",
    category: s.cat ?? "",
  }));
  const photos: Photo[] = d.photos.map((p, i) => ({
    id: `${id}-p${i}`,
    business_id: id,
    staff_id: staff.id,
    path: p.id,
    caption: p.caption,
    service_id: p.service !== undefined ? services[p.service]?.id ?? null : null,
    sort: i,
  }));
  const hours = Object.fromEntries(Object.entries(d.hours).map(([k, v]) => [k, v ? { open: v[0], close: v[1] } : null])) as PublicBusiness["hours"];
  return { business, staff, team: [staff], services, hours, photos };
}

/** Deposit shown on a sample service, worked out the same way as on a real page. */
export function demoDepositCents(d: DemoPage, s: Service) {
  if (s.pay_option === "shop" || !s.price_cents) return 0;
  return d.deposit.type === "pct" ? Math.round((s.price_cents * d.deposit.value) / 100) : Math.min(d.deposit.value, s.price_cents);
}

/** Every stock photo used, for the credits page. */
export const PHOTO_CREDITS = Array.from(
  new Map(DEMO_PAGES.flatMap((d) => [d.cover, ...d.photos]).map((p) => [p.id, p])).values(),
);
