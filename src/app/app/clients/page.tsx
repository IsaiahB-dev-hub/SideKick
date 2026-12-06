import Link from "next/link";
import type { Metadata } from "next";
import { requireBusiness } from "@/lib/data";
import { initials } from "@/lib/text";
import { fmtDay, zonedParts } from "@/lib/time";

export const metadata: Metadata = { title: "Clients" };

export default async function Clients({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const { supabase, business: b, me, isOwner } = await requireBusiness();
  const term = q.trim().replace(/[%,()]/g, "");
  // On a team, barbers see the clients who have booked with them or that they added. Owners see the whole shop.
  let ids: string[] = [];
  if (!isOwner) {
    const { data: mine } = await supabase.from("appointments").select("client_id").eq("staff_id", me.id).limit(5000);
    ids = [...new Set((mine ?? []).map((r) => r.client_id as string))];
  }
  const run = (withAddedBy: boolean) => {
    const query = supabase.from("clients").select("id, name, phone, appointments(starts_at, status, staff_id)").eq("business_id", b.id).order("name").limit(1000);
    const search = term ? `name.ilike.%${term}%,phone.ilike.%${term}%` : "";
    if (!isOwner) {
      // PostgREST takes one "or" filter, so a barber's search is folded into it.
      const inIds = `id.in.(${(ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]).join(",")})`;
      const mine = withAddedBy ? `${inIds},added_by.eq.${me.id}` : inIds;
      return query.or(search ? `and(or(${mine}),or(${search}))` : mine);
    }
    return search ? query.or(search) : query;
  };
  const first = await run(true);
  // Before the client-import database update, there's no added_by column yet.
  const data = first.error && !isOwner ? (await run(false)).data : first.data;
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
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Clients</h1>
        <Link className="btn ghost sm" href="/app/clients/import">Import</Link>
      </div>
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
        term ? (
          <p className="mut mt16">No one matches that.</p>
        ) : (
          <div className="card mt16">
            <b>Switching from another app?</b>
            <p className="mut sm" style={{ margin: "4px 0 10px" }}>Bring your whole client list from Booksy, Square, Vagaro or a spreadsheet in one step. New clients also show up here after their first booking.</p>
            <Link className="btn sm" href="/app/clients/import">Import clients</Link>
          </div>
        )
      )}
    </div>
  );
}
