/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import type { Metadata } from "next";
import { BackLink } from "@/components/BackLink";
import { PhotoUpload } from "@/components/PhotoUpload";
import { QuickAdd } from "@/components/QuickAdd";
import { proCraft, suggestProducts } from "@/lib/suggest";
import { SubmitButton } from "@/components/SubmitButton";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { deleteProductAction, moveExtraAction, saveProductAction } from "@/lib/actions/extras";
import { MAX_PRODUCTS, type Product } from "@/lib/extras";
import { money } from "@/lib/money";
import { photoUrl } from "@/lib/photos";
import { initials } from "@/lib/text";

export const metadata: Metadata = { title: "Products" };

type Search = { saved?: string; added?: string; err?: string };

function Fields({ p }: { p?: Product }) {
  const k = p?.id ?? "new";
  return (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <label className="f" htmlFor={`pn-${k}`} style={{ marginTop: 0 }}>Name</label>
      <input id={`pn-${k}`} name="name" maxLength={60} required defaultValue={p?.name} placeholder="Matte clay pomade" />
      <label className="f" htmlFor={`pp-${k}`}>Price ($)</label>
      <input id={`pp-${k}`} name="price" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={p ? (p.price_cents / 100).toString() : ""} placeholder="22" />
      <label className="f" htmlFor={`pd-${k}`}>Short description (optional)</label>
      <input id={`pd-${k}`} name="description" maxLength={160} defaultValue={p?.description} placeholder="Strong hold, no shine. 3 oz." />
    </>
  );
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business: b, me } = await requireBusiness();
  const { saved, added, err } = await searchParams;
  const [{ data, error }, { data: svc }] = await Promise.all([
    supabase.from("products").select("*").eq("staff_id", me.id).order("sort").order("created_at"),
    supabase.from("services").select("name").eq("staff_id", me.id).eq("active", true),
  ]);
  const products = (data ?? []) as Product[];
  const ideas = products.length < MAX_PRODUCTS ? suggestProducts(proCraft(me.tagline ?? "", (svc ?? []).map((s) => String(s.name))), products.map((p) => p.name)) : [];

  return (
    <div className="pad">
      <BackLink href="/app/setup" label="Setup" smart />
      <h1>Products</h1>
      <p className="mut sm">Show what you sell on your booking page. Clients can add products when they book, and you have them ready. They pay you at the visit, so nothing extra goes through SideKick.</p>
      {error && <p className="err" role="alert">Run the page extras SQL update in Supabase first (supabase-update-18-page-extras.sql).</p>}
      {(saved || added) && !err && <p className="good" role="status">{added ? "Added. Add a photo so it stands out." : "Saved."} <Link href={myLinkPath(b, me)}>See your page ›</Link></p>}
      {err && <p className="err" role="alert">{err}</p>}

      {products.length > 0 && (
        <div className="card mt16">
          {products.map((p, i) => (
            <details key={p.id} className="ex-row" style={{ display: "block" }}>
              <summary style={{ cursor: "pointer", listStyle: "none", display: "flex", gap: 12, alignItems: "center" }}>
                {p.photo_path ? <img src={photoUrl(p.photo_path)} alt="" style={{ width: 56, height: 56, borderRadius: 12, objectFit: "cover" }} /> : <span className="ex-blank" style={{ width: 56, height: 56, borderRadius: 12, display: "grid", placeItems: "center", background: "var(--s2)" }}>{initials(p.name)}</span>}
                <span style={{ flex: 1, display: "grid" }}>
                  <b>{p.name}</b>
                  <span className="sm mut">{money(p.price_cents)}{p.description ? ` · ${p.description}` : ""}</span>
                </span>
                <span className="sm" style={{ color: "var(--acc)", fontWeight: 600 }}>Edit</span>
              </summary>
              <div className="mt16"><PhotoUpload kind="product" target={p.id} label={p.photo_path ? "Change photo" : "Add photo"} /></div>
              <form action={saveProductAction} className="mt16">
                <Fields p={p} />
                <SubmitButton pending="Saving…" className="btn sm block mt16">Save</SubmitButton>
              </form>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                {i > 0 && <form action={moveExtraAction}><input type="hidden" name="table" value="products" /><input type="hidden" name="id" value={p.id} /><input type="hidden" name="dir" value="up" /><button className="btn ghost sm">Move up</button></form>}
                <form action={deleteProductAction}><input type="hidden" name="id" value={p.id} /><button className="btn ghost sm">Delete</button></form>
              </div>
            </details>
          ))}
        </div>
      )}

      {products.length < MAX_PRODUCTS && !error && (
        <>
          <QuickAdd items={ideas} action={saveProductAction} kind="product" />
          <h3 className="grp">{ideas.length ? "Or add your own" : "New product"}</h3>
          <form action={saveProductAction} className="card">
            <Fields />
            <SubmitButton pending="Adding…" className="btn block mt16">Add it</SubmitButton>
          </form>
        </>
      )}
      <div className="card mt16">
        <b>Good to know</b>
        <ul className="sm mut" style={{ margin: "6px 0 0", paddingLeft: 18 }}>
          <li>You&rsquo;re the seller. Collecting and paying any sales tax on products is up to you, the same as selling them at your chair.</li>
          <li>Only list products you have the right to sell, and use your own photos or ones you have permission to use.</li>
          <li>Keep descriptions factual. Don&rsquo;t promise medical or health results (like &ldquo;cures&rdquo; or &ldquo;regrows hair&rdquo;).</li>
        </ul>
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
