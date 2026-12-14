import Link from "next/link";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { SubmitButton } from "@/components/SubmitButton";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { deleteAddonAction, moveExtraAction, saveAddonAction } from "@/lib/actions/extras";
import { MAX_ADDONS, type Addon } from "@/lib/extras";
import { money } from "@/lib/money";
import type { Service } from "@/lib/types";
import { QuickAdd } from "@/components/QuickAdd";
import { proCraft, suggestAddons } from "@/lib/suggest";

export const metadata: Metadata = { title: "Add-ons" };

type Search = { saved?: string; added?: string; err?: string };

function Fields({ a, services }: { a?: Addon; services: Service[] }) {
  const k = a?.id ?? "new";
  const on = (id: string) => !a || a.service_ids.length === 0 || a.service_ids.includes(id);
  return (
    <>
      {a && <input type="hidden" name="id" value={a.id} />}
      <label className="f" htmlFor={`an-${k}`} style={{ marginTop: 0 }}>Name</label>
      <input id={`an-${k}`} name="name" maxLength={60} required defaultValue={a?.name} placeholder="Beard lineup, nail art, scalp treatment" />
      <div className="g2">
        <div>
          <label className="f" htmlFor={`ap-${k}`}>Adds to price ($)</label>
          <input id={`ap-${k}`} name="price" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={a ? (a.price_cents / 100).toString() : ""} placeholder="10" />
        </div>
        <div>
          <label className="f" htmlFor={`am-${k}`}>Adds time (min)</label>
          <input id={`am-${k}`} name="extra_min" type="number" inputMode="numeric" min={0} max={240} step={5} defaultValue={a?.extra_min ?? ""} placeholder="10" />
        </div>
      </div>
      {services.length > 1 && (
        <>
          <p className="f">Offered with</p>
          {services.map((s) => (
            <label key={s.id} className="chk sm" style={{ padding: "4px 0" }}>
              <input type="checkbox" name="svc" value={s.id} defaultChecked={on(s.id)} />
              <span>{s.name}</span>
            </label>
          ))}
        </>
      )}
      {services.length === 1 && <input type="hidden" name="svc" value={services[0].id} />}
    </>
  );
}

export default async function AddonsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business: b, me } = await requireBusiness();
  const { saved, added, err } = await searchParams;
  const [{ data: svc }, { data: rows, error }] = await Promise.all([
    supabase.from("services").select("*").eq("staff_id", me.id).eq("active", true).order("sort"),
    supabase.from("addons").select("*").eq("staff_id", me.id).order("sort").order("created_at"),
  ]);
  const services = (svc ?? []) as Service[];
  const addons = (rows ?? []) as Addon[];
  const name = (id: string) => services.find((s) => s.id === id)?.name;
  const ideas = addons.length < MAX_ADDONS ? suggestAddons(proCraft(me.tagline ?? "", services.map((s) => s.name)), addons.map((a) => a.name)) : [];

  return (
    <div className="pad">
      <BackLink href="/app/setup" label="Setup" smart />
      <h1>Add-ons</h1>
      <p className="mut sm">Small extras clients can tick when they book. Each one adds to the price and the time, and any deposit covers the total.</p>
      {error && <p className="err" role="alert">Run the page extras SQL update in Supabase first (supabase-update-18-page-extras.sql).</p>}
      {(saved || added) && !err && <p className="good" role="status">{added ? "Added." : "Saved."} <Link href={myLinkPath(b, me)}>See your page ›</Link></p>}
      {err && <p className="err" role="alert">{err}</p>}

      {addons.length > 0 && (
        <div className="card mt16">
          {addons.map((a, i) => (
            <details key={a.id} className="ex-row" style={{ display: "block" }}>
              <summary style={{ cursor: "pointer", listStyle: "none", display: "flex", gap: 12, alignItems: "center" }}>
                <span className="sp" style={{ flex: 1, display: "grid" }}>
                  <b>{a.name}</b>
                  <span className="sm mut">
                    +{money(a.price_cents)}{a.extra_min ? ` · +${a.extra_min} min` : ""} · {a.service_ids.length === 0 ? "Every service" : a.service_ids.map(name).filter(Boolean).join(", ") || "No services"}
                  </span>
                </span>
                <span className="sm" style={{ color: "var(--acc)", fontWeight: 600 }}>Edit</span>
              </summary>
              <form action={saveAddonAction} className="mt16">
                <Fields a={a} services={services} />
                <SubmitButton pending="Saving…" className="btn sm block mt16">Save</SubmitButton>
              </form>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                {i > 0 && <form action={moveExtraAction}><input type="hidden" name="table" value="addons" /><input type="hidden" name="id" value={a.id} /><input type="hidden" name="dir" value="up" /><button className="btn ghost sm">Move up</button></form>}
                <form action={deleteAddonAction}><input type="hidden" name="id" value={a.id} /><button className="btn ghost sm">Delete</button></form>
              </div>
            </details>
          ))}
        </div>
      )}

      {services.length === 0 ? (
        <p className="mut mt16">Add a service first, then add-ons to go with it. <Link href="/app/setup/services">Services ›</Link></p>
      ) : addons.length < MAX_ADDONS && !error ? (
        <>
          <QuickAdd items={ideas} action={saveAddonAction} kind="addon" />
          <h3 className="grp">{ideas.length ? "Or make your own" : "New add-on"}</h3>
          <form action={saveAddonAction} className="card">
            <Fields services={services} />
            <SubmitButton pending="Adding…" className="btn block mt16">Add it</SubmitButton>
          </form>
        </>
      ) : null}
      <p className="sm mut mt16">Clients see the add-ons for the service they picked, right above the times. The price they see before booking is the total.</p>
      <div style={{ height: 24 }} />
    </div>
  );
}
