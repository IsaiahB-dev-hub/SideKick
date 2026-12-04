import type { Business, Service, WorkingHours } from "@/lib/types";
import type { SetupInput } from "@/lib/setup-schema";

export function blankSetup(timezone = "America/Los_Angeles"): SetupInput {
  const day = { open: 540, close: 1080 };
  return {
    pro_name: "",
    business_name: "",
    handle: "",
    city: "",
    phone: "",
    timezone,
    services: [
      { name: "Haircut", price: 40, duration_min: 45, rebook_weeks: 3 },
      { name: "Beard trim", price: 25, duration_min: 30, rebook_weeks: 2 },
    ],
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
    services: services.filter((s) => s.active).map((s) => ({ id: s.id, name: s.name, price: s.price_cents / 100, duration_min: s.duration_min, rebook_weeks: s.rebook_weeks })),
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
