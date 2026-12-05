import Link from "next/link";
import type { Metadata } from "next";
import { requireBusiness } from "@/lib/data";
import { initials } from "@/lib/text";
import { fmtDay, zonedParts } from "@/lib/time";

export const metadata: Metadata = { title: "Clients" };

export default async function Clients({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const { supabase, business: b, me, isOwner } = await requireBusiness();
  let query = supabase.from("clients").select("id, name, phone, appointments(starts_at, status, staff_id)").eq("business_id", b.id).order("name").limit(300);
  // On a team, barbers see the clients who have booked with them. Owners see the whole shop.
  if (!isOwner) {
    const { data: mine } = await supabase.from("appointments").select("client_id").eq("staff_id", me.id).limit(5000);
    const ids = [...new Set((mine ?? []).map((r) => r.client_id as string))];
    query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%`);
  const { data } = await query;
  const now = new Date().getTime();
  const rows = (data ?? []).map((c) => {
    const appts = ((c.appointments ?? []) as { starts_at: string; status: string; staff_id: string }[]).filter((a) => isOwner || a.staff_id === me.id);
    const done = appts.filter((a) => a.status === "done").map((a) => Date.parse(a.starts_at)).sort((x, y) => y - x);
    const next = appts.filter((a) => a.status === "booked" && Date.parse(a.starts_at) > now).map((a) => Date.parse(a.starts_at)).sort((x, y) => x - y)[0];
    return { ...c, visits: done.length, last: done[0], next };
  });
  const day = (ms: number) => fmtDay(zonedParts(new Date(ms), b.timezone).day, { month: "short", day: "numeric" });
  return (
    <div className="pad">
      <h1>Clients</h1>
      <form className="mt16" role="search">
        <input name="q" type="search" defaultValue={q} placeholder="Search name or phone" aria-label="Search clients" />
      </form>
      {rows.length ? (
        <div className="list mt8">
          {rows.map((c) => (
            <Link key={c.id} href={`/app/clients/${c.id}`}>
              <span className="av">{initials(c.name)}</span>
              <span className="sp">
                <b>{c.name}</b>
                <br />
                <span className="mut sm">
                  {c.visits} visit{c.visits === 1 ? "" : "s"}
                  {c.last ? ` · last ${day(c.last)}` : ""}
                </span>
              </span>
              {c.next && <span className="pill sky">{day(c.next)}</span>}
            </Link>
          ))}
        </div>
      ) : (
        <p className="mut mt16">{term ? "No one matches that." : "Clients show up here after their first booking."}</p>
      )}
    </div>
  );
}
