import { BackLink } from "@/components/BackLink";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { saveClientNotesAction } from "@/lib/actions/calendar";
import { deleteClientAction } from "@/lib/actions/clients";
import { money } from "@/lib/money";
import { fmtDay, fmtTime, zonedParts } from "@/lib/time";
import type { Appointment, Client } from "@/lib/types";

const STATUS: Record<string, string> = { booked: "Upcoming", done: "Done", no_show: "No-show", cancelled: "Cancelled" };

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  const { supabase, business: b } = await requireBusiness();
  const { data: c } = await supabase.from("clients").select("*").eq("id", id).eq("business_id", b.id).maybeSingle();
  if (!c) notFound();
  const client = c as Client;
  const { data } = await supabase.from("appointments").select("*").eq("client_id", id).order("starts_at", { ascending: false }).limit(100);
  const appts = (data ?? []) as Appointment[];
  const done = appts.filter((a) => a.status === "done");
  const spent = done.reduce((s, a) => s + a.price_cents + a.tip_cents, 0);
  const noShows = appts.filter((a) => a.status === "no_show").length;
  return (
    <div className="pad">
      <BackLink href="/app/clients" label="Clients" smart />
      <h1>{client.name}</h1>
      <p className="mut">{client.phone ? <a href={`tel:${client.phone}`}>{client.phone}</a> : "No phone"}{client.email ? ` · ${client.email}` : ""}</p>
      <div className="g3 mt16">
        <div className="card"><div className="mut sm">Visits</div><b style={{ fontSize: 22 }}>{done.length}</b></div>
        <div className="card"><div className="mut sm">Spent</div><b style={{ fontSize: 22, color: "var(--mint)" }}>{money(spent)}</b></div>
        <div className="card"><div className="mut sm">No-shows</div><b style={{ fontSize: 22 }}>{noShows}</b></div>
      </div>
      <form action={saveClientNotesAction} className="card mt16">
        <input type="hidden" name="id" value={client.id} />
        <label className="f" htmlFor="c-name" style={{ marginTop: 0 }}>Name</label>
        <input id="c-name" name="name" defaultValue={client.name} />
        <label className="f" htmlFor="c-email">Email</label>
        <input id="c-email" name="email" type="email" defaultValue={client.email} />
        <label className="f" htmlFor="c-notes">Notes (only you see these)</label>
        <textarea id="c-notes" name="notes" defaultValue={client.notes} placeholder="Guard numbers, preferences, allergies…" />
        {saved && <p className="good">Saved.</p>}
        <button className="btn ghost block mt8">Save</button>
      </form>
      <h2 className="mt24">History</h2>
      {appts.length ? (
        <div className="list">
          {appts.map((a) => {
            const z = zonedParts(new Date(a.starts_at), b.timezone);
            return (
              <Link key={a.id} href={`/app?day=${z.day}&appt=${a.id}`}>
                <span className="sp"><b>{a.service_name}</b><br /><span className="mut sm">{fmtDay(z.day)} at {fmtTime(z.minutes)}</span></span>
                <span className={`pill${a.status === "done" ? " a" : a.status === "booked" ? " sky" : ""}`}>{STATUS[a.status]}</span>
              </Link>
            );
          })}
        </div>
      ) : (
        <>
          <p className="mut">No visits yet.</p>
          <details className="how mt24">
            <summary className="sm mut">Delete this client</summary>
            <form action={deleteClientAction}>
              <input type="hidden" name="id" value={client.id} />
              <p className="sm" style={{ margin: "0 0 8px" }}>This removes {client.name} from your list. You can only delete clients with no visits.</p>
              <button className="btn warn sm">Yes, delete</button>
            </form>
          </details>
        </>
      )}
    </div>
  );
}
