import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { bookedAfter, oldestVisitDay, type NudgeClient, type NudgeKind } from "@/lib/nudges";
import { zonedParts, zonedToUtc } from "@/lib/time";
import type { Business, Service, Staff } from "@/lib/types";

const PAGE = 1000;
/** Reads every row of a query, a page at a time (the database returns at most 1,000 per request). */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) return { rows: out, error };
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return { rows: out, error: null };
  }
}

export type NudgeData = {
  /** The database update for nudges hasn't been run yet. */
  missing: boolean;
  today: string;
  minutes: number;
  services: Service[];
  clients: NudgeClient[];
  /** The last 30 days: people messaged, and how many of them booked afterwards. */
  recent: { id: string; clientId: string; name: string; kind: NudgeKind; day: string }[];
  messaged: number;
  booked: number;
  /** Visits in the last 30 days that ended but were never marked done, so those clients can't show up. */
  unmarked: number;
};

/** One pro's clients with everything needed to decide who to message. Row level security applies. */
export async function loadNudgeData(supabase: SupabaseClient, b: Business, me: Staff, now = new Date()): Promise<NudgeData> {
  const tz = b.timezone;
  const z = zonedParts(now, tz);
  const since = zonedToUtc(oldestVisitDay(z.day), 0, tz).toISOString();
  const nowIso = now.toISOString();
  const monthAgo = new Date(now.getTime() - 30 * 864e5).toISOString();

  type Nudge = { id: string; client_id: string; staff_id: string; kind: NudgeKind; sent_at: string };
  type Visit = { client_id: string; service_id: string | null; service_name: string; starts_at: string; clients: { name: string; phone: string; no_nudges_at: string | null; sms_opt_out_at: string | null } | null };
  const [svc, nudges, visits, upcoming, made, unmarked] = await Promise.all([
    supabase.from("services").select("*").eq("staff_id", me.id).eq("active", true).order("sort"),
    readAll<Nudge>((f, t) =>
      supabase.from("client_nudges").select("id, client_id, staff_id, kind, sent_at").eq("business_id", b.id).gte("sent_at", monthAgo).order("sent_at", { ascending: false }).order("id").range(f, t)),
    readAll<Visit>((f, t) =>
      supabase
        .from("appointments")
        .select("client_id, service_id, service_name, starts_at, clients(name, phone, no_nudges_at, sms_opt_out_at)")
        .eq("staff_id", me.id)
        .eq("status", "done")
        .gte("starts_at", since)
        .order("starts_at", { ascending: false })
        .order("id")
        .range(f, t)),
    readAll<{ client_id: string }>((f, t) =>
      supabase.from("appointments").select("client_id").eq("business_id", b.id).in("status", ["booked", "pending"]).gt("starts_at", nowIso).order("id").range(f, t)),
    readAll<{ client_id: string; created_at: string }>((f, t) =>
      supabase.from("appointments").select("client_id, created_at").eq("staff_id", me.id).in("status", ["booked", "done"]).gte("created_at", monthAgo).order("id").range(f, t)),
    supabase.from("appointments").select("id", { count: "exact", head: true }).eq("staff_id", me.id).eq("status", "booked").lt("ends_at", nowIso).gte("ends_at", monthAgo),
  ]);

  const dayOf = (iso: string) => zonedParts(new Date(iso), tz).day;
  const lastNudge = new Map<string, string>();
  for (const n of nudges.rows) if (!lastNudge.has(n.client_id)) lastNudge.set(n.client_id, dayOf(n.sent_at));
  const booked = new Set(upcoming.rows.map((r) => r.client_id));

  const clients = new Map<string, NudgeClient>();
  for (const v of visits.rows) {
    if (!v.clients) continue;
    let c = clients.get(v.client_id);
    if (!c) {
      c = {
        id: v.client_id,
        name: v.clients.name,
        phone: v.clients.phone,
        optedOut: !!v.clients.no_nudges_at || !!v.clients.sms_opt_out_at,
        visits: [],
        hasUpcoming: booked.has(v.client_id),
        lastNudge: lastNudge.get(v.client_id) ?? null,
      };
      clients.set(v.client_id, c);
    }
    c.visits.push({ day: dayOf(v.starts_at), serviceId: v.service_id, serviceName: v.service_name });
  }

  const mine = nudges.rows.filter((n) => n.staff_id === me.id);
  return {
    missing: !!(nudges.error || visits.error),
    today: z.day,
    minutes: z.minutes,
    services: (svc.data ?? []) as Service[],
    clients: [...clients.values()],
    recent: mine.map((n) => ({ id: n.id, clientId: n.client_id, name: clients.get(n.client_id)?.name ?? "Client", kind: n.kind, day: dayOf(n.sent_at) })),
    messaged: new Set(mine.map((n) => n.client_id)).size,
    booked: bookedAfter(mine, made.rows),
    unmarked: unmarked.count ?? 0,
  };
}
