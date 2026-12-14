/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import { BackLink } from "@/components/BackLink";
import type { Metadata } from "next";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { PhotoUpload } from "@/components/PhotoUpload";
import { SubmitButton } from "@/components/SubmitButton";
import { removeCoverAction } from "@/lib/actions/photos";
import { saveLookAction, savePresetAction } from "@/lib/actions/look";
import { photoUrl } from "@/lib/photos";
import { SITE_FONT_VARS } from "@/lib/site-fonts";
import {
  ACCENTS, LAYOUTS, SITE_BUTTONS, SITE_FONTS, SITE_SECTIONS, STYLE_PRESETS, THEMES,
  currentPreset, pageChecklist, pageStyle, type StylePreset,
} from "@/lib/page-style";
import type { Service } from "@/lib/types";

export const metadata: Metadata = { title: "Booking page look" };

type Search = { saved?: string; style?: string; err?: string };

/** Colors for a preset's little preview, so each tile looks like the page it makes. */
function presetVars(p: StylePreset): React.CSSProperties {
  const a = ACCENTS.find((x) => x.key === p.accent) ?? ACCENTS[0];
  const dark = p.theme === "dark";
  const acc = dark ? a.dark : a.light;
  return {
    "--acc": acc,
    "--acc2": `color-mix(in srgb, ${acc} 22%, ${dark ? "#1a1614" : "#f7f3ee"})`,
    "--s2": dark ? "#1a1614" : "#efe9e1",
    "--s3": dark ? "#3a322d" : "#ddd3c7",
  } as React.CSSProperties;
}

export default async function LookPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business: b, me } = await requireBusiness();
  const { saved, style, err } = await searchParams;
  const st = pageStyle(me);
  const [{ data }, { count: photoCount }] = await Promise.all([
    supabase.from("services").select("*").eq("staff_id", me.id).eq("active", true).order("sort"),
    supabase.from("photos").select("id", { count: "exact", head: true }).eq("staff_id", me.id),
  ]);
  const services = (data ?? []) as Service[];
  const link = myLinkPath(b, me);
  const ready = "page_layout" in me;
  const now = currentPreset(st);
  const picked = STYLE_PRESETS.find((p) => p.key === style);
  const todo = pageChecklist(st, photoCount ?? 0, services);
  const left = todo.filter((t) => !t.done);

  return (
    <div className={`pad ${SITE_FONT_VARS}`}>
      <BackLink href="/app/setup" label="Setup" smart />
      <div className="lk-head">
        <h1>Booking page look</h1>
        <Link className="btn ghost sm" href={link}>See my page</Link>
      </div>
      {!ready && <p className="err" role="alert">Run the booking page SQL update in Supabase first (supabase-update-14-booking-page.sql). Until then these settings can&rsquo;t be saved.</p>}
      {picked && !err && <p className="good" role="status">Your page now uses the {picked.label} style. <Link href={link}>See it ›</Link></p>}
      {saved && !err && <p className="good" role="status">Saved. <Link href={link}>See your page ›</Link></p>}
      {err && <p className="err" role="alert">{err}</p>}

      {/* What's left, so nobody has to hunt through settings. */}
      <div className="card mt16 lk-todo">
        <div className="lk-todo-h">
          <b>{left.length ? `${todo.length - left.length} of ${todo.length} done` : "Your page is all set"}</b>
          <span className="lk-bar" aria-hidden="true"><i style={{ width: `${((todo.length - left.length) / todo.length) * 100}%` }} /></span>
        </div>
        {left.length > 0 && (
          <ul>
            {left.map((t) => <li key={t.key}><a href={t.href}>{t.label} ›</a></li>)}
          </ul>
        )}
      </div>

      <h3 className="grp">Pick a style</h3>
      <p className="sm mut lk-hint">One tap and it&rsquo;s saved. You can fine-tune it further down.</p>
      <form action={savePresetAction} className="lk-presets">
        {STYLE_PRESETS.map((p) => (
          <button key={p.key} type="submit" name="preset" value={p.key} className={`lk-preset${now?.key === p.key ? " on" : ""}`} aria-pressed={now?.key === p.key}>
            <span className={`lk-mini ${p.layout}${p.theme === "dark" ? " dk" : ""}${p.layout === "website" ? ` b-${p.button}` : ""}`} style={presetVars(p)} aria-hidden="true"><i /><i /><i /><i /></span>
            <b>{p.label}{now?.key === p.key && <em> · Yours</em>}</b>
            <span className="sm mut">{p.sub}</span>
          </button>
        ))}
      </form>

      <h3 className="grp" id="cover">Cover photo</h3>
      <div className="card">
        {st.coverPath && <img className="lk-cover" src={photoUrl(st.coverPath)} alt="Your cover photo" />}
        <p className="sm mut" style={{ margin: "0 0 10px" }}>A wide shot of your work or your space. Without one, your newest work photo is used.</p>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <PhotoUpload kind="cover" label={st.coverPath ? "Change cover" : "Add cover photo"} />
          {st.coverPath && <form action={removeCoverAction}><button className="btn ghost sm">Remove</button></form>}
          <Link className="btn ghost sm" href="/app/photos">Work photos</Link>
        </div>
        <p className="sm mut" style={{ margin: "10px 0 0" }}>Only post photos you took or have permission to use, and get a client&rsquo;s OK before showing their face.</p>
      </div>

      <form action={saveLookAction}>
        <h3 className="grp" id="about">About you</h3>
        <div className="card">
          <label className="f" htmlFor="lkT" style={{ marginTop: 0 }}>One line about what you do</label>
          <input id="lkT" name="tagline" maxLength={80} defaultValue={st.tagline} placeholder="Barber · Fades, tapers, beard work" />
          <label className="f" htmlFor="lkB">Bio</label>
          <textarea id="lkB" name="bio" maxLength={600} rows={3} defaultValue={st.bio} placeholder="What clients can expect when they book with you." />
        </div>

        <h3 className="grp" id="links">Links</h3>
        <div className="card lk-links">
          <label className="f" htmlFor="lkI" style={{ marginTop: 0 }}>Instagram</label>
          <input id="lkI" name="instagram" defaultValue={st.instagram ? `@${st.instagram}` : ""} placeholder="@yourname" autoCapitalize="none" />
          <label className="f" htmlFor="lkK">TikTok</label>
          <input id="lkK" name="tiktok" defaultValue={st.tiktok ? `@${st.tiktok}` : ""} placeholder="@yourname" autoCapitalize="none" />
          <details className="lk-more" open={!!(st.facebook || st.website)}>
            <summary>Facebook or website</summary>
            <label className="f" htmlFor="lkF">Facebook</label>
            <input id="lkF" name="facebook" defaultValue={st.facebook} placeholder="facebook.com/yourpage" autoCapitalize="none" />
            <label className="f" htmlFor="lkW">Website</label>
            <input id="lkW" name="website" type="text" inputMode="url" defaultValue={st.website} placeholder="yourwebsite.com" autoCapitalize="none" />
          </details>
        </div>

        <SubmitButton pending="Saving…" className="btn block mt16">Save</SubmitButton>

        <h3 className="grp">More options</h3>
        <p className="sm mut lk-hint">All optional. Your page already looks good without these.</p>

        <details className="card lk-sec">
          <summary><b>Fine-tune the look</b><span className="sm mut">Layout, colors{st.layout === "website" ? ", lettering and menu" : ""}</span></summary>
          <p className="f">Layout</p>
          <div className="lk-lay">
            {LAYOUTS.map((l) => (
              <label key={l.value} className="lk-opt">
                <input type="radio" name="layout" value={l.value} defaultChecked={st.layout === l.value} />
                <span className={`lk-mini ${l.value}`} aria-hidden="true"><i /><i /><i /><i /></span>
                <b>{l.label}</b>
              </label>
            ))}
          </div>
          <p className="f">Light or dark</p>
          <div className="lk-row">
            {THEMES.map((t) => (
              <label key={t.value} className="lk-pill"><input type="radio" name="theme" value={t.value} defaultChecked={st.theme === t.value} /><span>{t.label}</span></label>
            ))}
          </div>
          <p className="f">Accent color</p>
          <div className="lk-row">
            {ACCENTS.map((a) => (
              <label key={a.key} className="lk-sw" title={a.label}>
                <input type="radio" name="accent" value={a.key} defaultChecked={st.accent.key === a.key} aria-label={a.label} />
                <span style={{ background: `linear-gradient(135deg, ${a.light} 50%, ${a.dark} 50%)` }} />
              </label>
            ))}
          </div>

          {/* Only shown while the Website layout is picked (see .lk-site in globals.css). */}
          <div className="lk-site">
            <p className="f">Name on your site</p>
            <input name="site_name" maxLength={30} defaultValue={st.site.name} placeholder={b.business_name} aria-label="Name on your site" />
            <p className="f">Line under the Book button</p>
            <input name="site_sub" maxLength={40} defaultValue={st.site.sub} placeholder={`Barber · ${b.city || "Your city"}`} aria-label="Line under the Book button" />
            <p className="f">Lettering</p>
            <div className="lk-row">
              {SITE_FONTS.map((f) => (
                <label key={f.value} className="lk-pill"><input type="radio" name="site_font" value={f.value} defaultChecked={st.site.font === f.value} /><span className={`lk-font ${f.value}`}>{f.label}</span></label>
              ))}
            </div>
            <p className="f">Book buttons</p>
            <div className="lk-row">
              {SITE_BUTTONS.map((f) => (
                <label key={f.value} className="lk-pill"><input type="radio" name="site_button" value={f.value} defaultChecked={st.site.button === f.value} /><span>{f.label}</span></label>
              ))}
            </div>
            <p className="f">Menu sections</p>
            <div className="lk-secs">
              <label className="chk sm"><input type="checkbox" checked disabled /><span>Services (always on)</span></label>
              {SITE_SECTIONS.map((x) => (
                <label key={x.key} className="chk sm"><input type="checkbox" name={`show_${x.key}`} value="1" defaultChecked={!st.site.hidden.includes(x.key)} /><span>{x.label}</span></label>
              ))}
            </div>
            <p className="sm mut" style={{ margin: "6px 0 0" }}>A section only shows once it has something in it, like photos for Portfolio or products for Shop.</p>
          </div>
        </details>

        <details className="card lk-sec" open={!!st.locationNote || st.goodToKnow.length > 0}>
          <summary><b>Where you work and good to know</b><span className="sm mut">Location note and house rules</span></summary>
          <label className="f" htmlFor="lkL">Where you work</label>
          <input id="lkL" name="location_note" maxLength={80} defaultValue={st.locationNote} placeholder="Northside Studio, Suite 4" />
          <p className="sm mut" style={{ margin: "6px 0 0" }}>Shown with your city{b.city ? ` (${b.city})` : ""}. Working from home? Leave this blank and share the address after they book.</p>
          <label className="f" htmlFor="lkG">Good to know (one per line, up to 6)</label>
          <textarea id="lkG" name="good_to_know" rows={3} defaultValue={st.goodToKnow.join("\n")} placeholder={"Running 15+ minutes late may mean a shorter service.\nPlease book a spot for anyone getting a service."} />
          <p className="sm mut" style={{ margin: "6px 0 0" }}>Your deposit, cancellation and no-show rules already show from your settings.</p>
        </details>

        {services.length > 0 && (
          <details className="card lk-sec" id="menu">
            <summary><b>Service descriptions</b><span className="sm mut">A short line and a heading for each service</span></summary>
            {services.map((s, i) => (
              <div key={s.id} className={i ? "lk-svc" : "lk-svc first"}>
                <input type="hidden" name="svc" value={s.id} />
                <b>{s.name}</b>
                <div className="lk-two">
                  <input name={`desc_${s.id}`} maxLength={160} defaultValue={s.description ?? ""} placeholder="Short description" aria-label={`${s.name} description`} />
                  <input name={`cat_${s.id}`} maxLength={40} defaultValue={s.category ?? ""} placeholder="Heading, like Cuts or Color" aria-label={`${s.name} heading`} />
                </div>
              </div>
            ))}
          </details>
        )}

        <SubmitButton pending="Saving…" className="btn block mt16">Save</SubmitButton>
      </form>
      <div style={{ height: 24 }} />
    </div>
  );
}
