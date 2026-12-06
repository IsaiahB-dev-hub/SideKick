import type { Business, Service, WorkingHours } from "@/lib/types";
import type { SetupInput } from "@/lib/setup-schema";

type Starter = SetupInput["services"];

/** What the pro does. Picking one in setup fills in a few starter services they can edit. */
export const CRAFTS: { id: string; label: string; services: Starter }[] = [
  {
    id: "barber",
    label: "Barber",
    services: [
      { name: "Haircut", price: 40, duration_min: 45, rebook_weeks: 3 },
      { name: "Beard trim", price: 25, duration_min: 30, rebook_weeks: 2 },
    ],
  },
  {
    id: "hair",
    label: "Hair stylist",
    services: [
      { name: "Women's cut and style", price: 65, duration_min: 60, rebook_weeks: 6 },
      { name: "Silk press", price: 85, duration_min: 90, rebook_weeks: 3 },
      { name: "Color", price: 120, duration_min: 120, rebook_weeks: 8 },
    ],
  },
  {
    id: "braids",
    label: "Braids and locs",
    services: [
      { name: "Knotless braids", price: 200, duration_min: 300, rebook_weeks: 6 },
      { name: "Loc retwist", price: 90, duration_min: 120, rebook_weeks: 4 },
    ],
  },
  {
    id: "nails",
    label: "Nail tech",
    services: [
      { name: "Gel manicure", price: 45, duration_min: 60, rebook_weeks: 3 },
      { name: "Acrylic full set", price: 65, duration_min: 90, rebook_weeks: 3 },
      { name: "Fill", price: 45, duration_min: 60, rebook_weeks: 2 },
    ],
  },
  {
    id: "lashes",
    label: "Lashes and brows",
    services: [
      { name: "Classic lash full set", price: 120, duration_min: 120, rebook_weeks: 3 },
      { name: "Lash fill", price: 60, duration_min: 60, rebook_weeks: 2 },
      { name: "Brow shaping", price: 30, duration_min: 30, rebook_weeks: 4 },
    ],
  },
  {
    id: "makeup",
    label: "Makeup artist",
    services: [
      { name: "Full glam", price: 90, duration_min: 75, rebook_weeks: 8 },
      { name: "Soft glam", price: 70, duration_min: 60, rebook_weeks: 8 },
    ],
  },
  {
    id: "skin",
    label: "Esthetician",
    services: [
      { name: "Signature facial", price: 90, duration_min: 60, rebook_weeks: 4 },
      { name: "Brow wax", price: 20, duration_min: 15, rebook_weeks: 4 },
    ],
  },
  {
    id: "other",
    label: "Something else",
    services: [{ name: "", price: 50, duration_min: 60, rebook_weeks: 4 }],
  },
];

export function starterServices(craftId: string): Starter {
  return (CRAFTS.find((c) => c.id === craftId) ?? CRAFTS[CRAFTS.length - 1]).services.map((s) => ({ ...s }));
}

export function blankSetup(timezone = "America/Los_Angeles"): SetupInput {
  const day = { open: 540, close: 1080 };
  return {
    pro_name: "",
    business_name: "",
    handle: "",
    city: "",
    phone: "",
    timezone,
    // Filled in when the pro picks what they do on the first step.
    services: [{ name: "", price: 50, duration_min: 60, rebook_weeks: 4 }],
    hours: { "0": null, "1": null, "2": day, "3": day, "4": day, "5": day, "6": { open: 540, close: 1020 } },
    buffer_minutes: 10,
    deposit_type: "pct",
    deposit_value: 25,
    cancel_window_hours: 24,
    card_on_file: true,
    no_show_pct: 50,
    auto_charge_no_show: true,
  };
}

export function setupFromBusiness(b: Business, services: Service[], hours: WorkingHours[]): SetupInput {
  const h: SetupInput["hours"] = { "0": null, "1": null, "2": null, "3": null, "4": null, "5": null, "6": null };
  for (const r of hours) h[String(r.weekday)] = { open: r.open_min, close: r.close_min };
  return {
    pro_name: b.pro_name,
    business_name: b.business_name,
    handle: b.handle,
    city: b.city,
    phone: b.phone,
    timezone: b.timezone,
    services: services.filter((s) => s.active).map((s) => ({ id: s.id, name: s.name, price: s.price_cents / 100, duration_min: s.duration_min, rebook_weeks: s.rebook_weeks, pay_option: s.pay_option ?? "deposit" })),
    hours: h,
    buffer_minutes: b.buffer_minutes,
    deposit_type: b.deposit_type,
    deposit_value: b.deposit_type === "pct" ? b.deposit_value : b.deposit_value / 100,
    cancel_window_hours: b.cancel_window_hours,
    card_on_file: b.card_on_file,
    no_show_pct: b.no_show_pct,
    auto_charge_no_show: b.auto_charge_no_show,
  };
}
