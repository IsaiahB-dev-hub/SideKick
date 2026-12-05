import { loadByToken } from "@/lib/booking";
import { isSupabaseConfigured, siteUrl } from "@/lib/env";
import { icsEvent } from "@/lib/ics";

// "Add to calendar": a calendar file for this booking. Phones open it straight into the calendar app.
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isSupabaseConfigured) return new Response("Not found", { status: 404 });
  const r = await loadByToken(token);
  if (!r || r.appt.status !== "booked") return new Response("Not found", { status: 404 });
  const { appt, pb } = r;
  const b = pb.business;
  const manage = `${siteUrl()}/b/${token}`;
  const body = icsEvent({
    uid: appt.id,
    start: new Date(appt.starts_at),
    end: new Date(appt.ends_at),
    title: `${appt.service_name} with ${pb.staff.name}`,
    location: [b.business_name, b.city].filter(Boolean).join(", "),
    description: `${b.phone ? `Questions? Call or text ${b.phone}. ` : ""}Change or cancel: ${manage}`,
    url: manage,
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="appointment.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
