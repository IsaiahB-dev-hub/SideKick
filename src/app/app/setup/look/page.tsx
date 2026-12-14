/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import { BackLink } from "@/components/BackLink";
import type { Metadata } from "next";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { PhotoUpload } from "@/components/PhotoUpload";
import { SubmitButton } from "@/components/SubmitButton";
import { removeCoverAction } from "@/lib/actions/photos";
import { saveLookAction } from "@/lib/actions/look";
import { photoUrl } from "@/lib/photos";
import { SITE_FONT_VARS } from "@/lib/site-fonts";
import { ACCENTS, LAYOUTS, SITE_BUTTONS, SITE_FONTS, SITE_SECTIONS, THEMES, pageStyle } from "@/lib/page-style";
import type { Service } from "@/lib/types";

export const metadata: Metadata = { title: "Booking page look" };

type Search = { saved?: string; err?: string };

export default async function LookPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, business: b, me } = await requireBusiness();
  const { saved, err } = await searchParams;
  const st = pageStyle(me);
  const { data } = await supabase.from("services").select("*").eq("staff_id", me.id).eq("active", true).order("sort");
  const services = (data ?? []) as Service[];
  const link = myLinkPath(b, me);
  const ready = "page_layout" in me;

  return (
    <div className={`pad ${SITE_FONT_VARS}`}>
      <BackLink href="/app/setup" label="Setup" smart />
      <h1>Booking page look</h1>
      <p className="mut sm">Make {link} feel like yours. Clients see this before they book.</p>
      {!ready && <p className="err" role="alert">Run the booking page SQL update in Supabase first (supabase-update-14-booking-page.sql). Until then these settings can&rsquo;t be saved.</p>}
      {saved && !err && <p className="good" role="status">Saved. <Link href={link}>See your page ›</Link></p>}
      {err && <p className="err" role="alert">{err}</p>}

      <div className="card mt16">
        <b>Cover photo</b>
        <p className="sm mut" style={{ margin: "4px 0 10px" }}>A wide shot of your work or your space. Without one, your newest work photo is used.</p>
        {st.coverPath && <img className="lk-cover" src={photoUrl(st.coverPath)} alt="Your cover photo" />}
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <PhotoUpload kind="cover" label={st.coverPath ? "Change cover" : "Add cover photo"} />
          {st.coverPath && <form action={removeCoverAction}><button className="btn ghost sm">Remove</button></form>}
          <Link className="btn ghost sm" href="/app/photos">Profile and work photos</Link>
        </div>
        <p className="sm mut" style={{ margin: "10px 0 0" }}>Only post photos you took or have permission to use, and get a client&rsquo;s OK before showing their face.</p>
      </div>

      <form action={saveLookAction}>
        <h3 className="grp">Layout</h3>
        <div className="lk-lay">
          {LAYOUTS.map((l) => (
            <label key={l.value} className="lk-opt">
              <input type="radio" name="layout" value={l.value} defaultChecked={st.layout === l.value} />
              <span className={`lk-mini ${l.value}`} aria-hidden="true"><i /><i /><i /><i /></span>
              <b>{l.label}</b>
              <span className="sm mut">{l.sub}</span>
            </label>
          ))}
        </div>

        <h3 className="grp">Website layout</h3>
        <div className="card">
          <p className="sm mut" style={{ marginTop: 0 }}>These only change the Website layout. Your cover photo is the full-screen home photo.</p>
          <label className="f" htmlFor="lkSN">Name on your site</label>
          <input id="lkSN" name="site_name" maxLength={30} defaultValue={st.site.name} placeholder={b.business_name} />
          <label className="f" htmlFor="lkSS">Line under the Book button</label>
          <input id="lkSS" name="site_sub" maxLength={40} defaultValue={st.site.sub} placeholder={`Barber · ${b.city || "Your city"}`} />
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

        <h3 className="grp">Colors</h3>
        <div className="card">
          <p className="f" style={{ marginTop: 0 }}>Light or dark</p>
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
          <p className="sm mut" style={{ margin: "8px 0 0" }}>Each color has a light and a dark shade, so it reads well either way.</p>
        </div>

        <h3 className="grp">About you</h3>
        <div className="card">
          <label className="f" htmlFor="lkT" style={{ marginTop: 0 }}>One line about what you do</label>
          <input id="lkT" name="tagline" maxLength={80} defaultValue={st.tagline} placeholder="Barber · Fades, tapers, beard work" />
          <label className="f" htmlFor="lkB">Bio</label>
          <textarea id="lkB" name="bio" maxLength={600} rows={4} defaultValue={st.bio} placeholder="What clients can expect when they sit in your chair." />
          <label className="f" htmlFor="lkL">Where you work (optional)</label>
          <input id="lkL" name="location_note" maxLength={80} defaultValue={st.locationNote} placeholder="Northside Studio, Suite 4" />
          <p className="sm mut" style={{ margin: "6px 0 0" }}>Shown with your city{b.city ? ` (${b.city})` : ""}. Working from home? Leave this blank and share the address after they book.</p>
        </div>

        <h3 className="grp">Links</h3>
        <div className="card">
          <label className="f" htmlFor="lkI" style={{ marginTop: 0 }}>Instagram</label>
          <input id="lkI" name="instagram" defaultValue={st.instagram ? `@${st.instagram}` : ""} placeholder="@yourname" autoCapitalize="none" />
          <label className="f" htmlFor="lkF">Facebook</label>
          <input id="lkF" name="facebook" defaultValue={st.facebook} placeholder="facebook.com/yourpage" autoCapitalize="none" />
          <label className="f" htmlFor="lkK">TikTok</label>
          <input id="lkK" name="tiktok" defaultValue={st.tiktok ? `@${st.tiktok}` : ""} placeholder="@yourname" autoCapitalize="none" />
          <label className="f" htmlFor="lkW">Website</label>
          <input id="lkW" name="website" type="text" inputMode="url" defaultValue={st.website} placeholder="yourwebsite.com" autoCapitalize="none" />
        </div>

        <h3 className="grp">Good to know</h3>
        <div className="card">
          <p className="sm mut" style={{ marginTop: 0 }}>Your deposit, cancellation and no-show rules show automatically from your settings. Add anything else here, one per line (up to 6).</p>
          <textarea name="good_to_know" rows={4} defaultValue={st.goodToKnow.join("\n")} placeholder={"Please arrive with clean, bare nails.\nRunning 15+ minutes late may mean a shorter service.\nPlease book a spot for anyone getting a service."} aria-label="Good to know" />
        </div>

        {services.length > 0 && (
          <>
            <h3 className="grp">Service menu</h3>
            <p className="sm mut" style={{ margin: "0 0 8px" }}>Optional: a short description and a heading to group services (like &ldquo;Cuts&rdquo; or &ldquo;Add-ons&rdquo;). Tag a work photo with a service and it shows next to it.</p>
            <div className="card">
              {services.map((s, i) => (
                <div key={s.id} className={i ? "lk-svc" : "lk-svc first"}>
                  <input type="hidden" name="svc" value={s.id} />
                  <b>{s.name}</b>
                  <div className="lk-two">
                    <input name={`cat_${s.id}`} maxLength={40} defaultValue={s.category ?? ""} placeholder="Heading" aria-label={`${s.name} heading`} />
                    <input name={`desc_${s.id}`} maxLength={160} defaultValue={s.description ?? ""} placeholder="Short description" aria-label={`${s.name} description`} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <SubmitButton pending="Saving…" className="btn block mt16">Save</SubmitButton>
      </form>
      <Link className="btn ghost sm block center mt16" href={link}>See your booking page</Link>
      <div style={{ height: 24 }} />
    </div>
  );
}
