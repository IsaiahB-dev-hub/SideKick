import { z } from "zod";
import { cleanHandle, handleProblem } from "@/lib/text";
import { isValidTimeZone } from "@/lib/time";

const dayHours = z.object({ open: z.number().int().min(0).max(1440), close: z.number().int().min(0).max(1440) }).nullable();

export const setupSchema = z
  .object({
    pro_name: z.string().trim().min(1, "Add your name").max(80),
    business_name: z.string().trim().min(1, "Add your shop or brand name").max(80),
    handle: z.string().transform(cleanHandle),
    city: z.string().trim().max(80).default(""),
    phone: z.string().trim().max(30).default(""),
    timezone: z.string().refine(isValidTimeZone, "Unknown time zone"),
    services: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          name: z.string().trim().min(1).max(80),
          price: z.number().min(0).max(100000),
          duration_min: z.number().int().min(5).max(600),
          rebook_weeks: z.number().int().min(1).max(52),
          // "shop" = client pays in person, nothing charged online.
          pay_option: z.enum(["deposit", "shop"]).default("deposit"),
        }),
      )
      .min(1, "Add at least one service")
      .max(60),
    hours: z.record(z.string(), dayHours),
    buffer_minutes: z.number().int().min(0).max(120),
    deposit_type: z.enum(["pct", "flat"]),
    deposit_value: z.number().min(0).max(100000),
    cancel_window_hours: z.number().int().min(0).max(168),
    card_on_file: z.boolean(),
    no_show_pct: z.number().int().min(0).max(100),
    auto_charge_no_show: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const p = handleProblem(v.handle);
    if (p) ctx.addIssue({ code: "custom", message: p, path: ["handle"] });
    if (v.deposit_type === "pct" && v.deposit_value > 100) ctx.addIssue({ code: "custom", message: "Deposit percent can't be over 100", path: ["deposit_value"] });
    const open = Object.values(v.hours).filter(Boolean) as { open: number; close: number }[];
    if (!open.length) ctx.addIssue({ code: "custom", message: "Pick at least one working day", path: ["hours"] });
    if (open.some((h) => h.close <= h.open)) ctx.addIssue({ code: "custom", message: "Closing time must be after opening time", path: ["hours"] });
  });

export type SetupInput = z.input<typeof setupSchema>;
export type SetupData = z.output<typeof setupSchema>;
