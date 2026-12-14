/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import type { PublicBusiness } from "@/lib/booking";
import type { Business, Service } from "@/lib/types";
import type { Photo } from "@/lib/photos";
import { photoUrl } from "@/lib/photos";
import { money } from "@/lib/money";
import { firstName, initials } from "@/lib/text";
import { addDays, fmtDay, fmtDuration, fmtTime } from "@/lib/time";
import { groupServices, hoursRows, policyItems, websiteLabel, type PageStyle } from "@/lib/page-style";
import { SiteMenu } from "@/components/SiteMenu";
import { SITE_FONT_VARS } from "@/lib/site-fonts";
import { REVIEWS_SHOWN, reviewStats, stars, type Product, type Review } from "@/lib/extras";

/** What the page needs beyond the booking data: the look, links, and real next openings. */
export type ProPageProps = {
  pb: PublicBusiness;
  st: PageStyle;
  base: string;
  trail: string;
  /** Business settings to describe in the policy (deposit zeroed when the pro can't take cards yet). */
  policyFrom: Pick<Business, "deposit_type" | "deposit_value" | "cancel_window_hours" | "no_show_pct">;
  /** Per service: what the client pays up front, e.g. " · $20 deposit". */
  payNote: (s: Service) => string;
  soon: { day: string; times: number[] } | null;
  today: string;
  /** The service the client picked before stepping back from the times step (and the day they were looking at). */
  picked?: { service: string; day?: string };
  /** Turns a stored photo path into an image address. Sample pages pass their own (licensed stock photos). */
  photoSrc?: (path: string) => string;
  /** Sample pages: reviews are made-up examples, so they're labeled "Sample review", never "Verified visit". */
  sample?: boolean;
};

const Ico = {
  ig: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".6" /></svg>,
  tt: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" /><path d="M14 3c.5 2.6 2.4 4.4 5 4.6" /></svg>,
  web: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>,
  msg: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>,
  pin: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
  card: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /></svg>,
  cal: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>,
  clock: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  fb: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" /></svg>,
  info: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></svg>,
};

function dayLabel(day: string, today: string) {
  if (day === today) return "Today";
  if (day === addDays(today, 1)) return "Tomorrow";
  return fmtDay(day, { weekday: "short" });
}

/** Shared pieces of both layouts. */
function parts(p: ProPageProps) {
  const { pb, st } = p;
  const { business: b, staff, services } = pb;
  const photos = pb.photos ?? [];
  const solo = pb.team.length <= 1;
  const title = solo ? b.business_name : staff.name;
  const sub = solo && staff.name !== b.business_name ? `with ${staff.name}` : !solo ? b.business_name : "";
  const pro = firstName(staff.name);
  const avatar = staff.role === "owner" ? staff.avatar_path ?? b.avatar_path : staff.avatar_path;
  const cover = st.coverPath ?? photos[0]?.path ?? null;
  const thumb = (s: Service) => photos.find((ph) => ph.service_id === s.id)?.path ?? null;
  const first = services[0];
  const slots = p.soon && first ? p.soon.times.slice(0, 6).map((t) => ({ t, href: `${p.base}?service=${first.id}&day=${p.soon!.day}&time=${t}${p.trail}` })) : [];
  const nextText = p.soon && p.soon.times.length ? `${dayLabel(p.soon.day, p.today)} ${fmtTime(p.soon.times[0])}` : "";
  const bookingSoon = !!p.soon && p.soon.day <= addDays(p.today, 6);
  const where = [st.locationNote, b.city].filter(Boolean).join(", ");
  const policies = policyItems(p.policyFrom);
  const socials = [
    st.instagram && { k: "ig" as const, href: `https://instagram.com/${st.instagram}`, label: `@${st.instagram}` },
    st.tiktok && { k: "tt" as const, href: `https://www.tiktok.com/@${st.tiktok}`, label: "TikTok" },
    st.website && { k: "web" as const, href: st.website, label: websiteLabel(st.website) },
  ].filter(Boolean) as { k: "ig" | "tt" | "web"; href: string; label: string }[];
  const svcHref = (s: Service) => `${p.base}?service=${s.id}${p.picked?.service === s.id && p.picked.day ? `&day=${p.picked.day}` : ""}${p.trail}`;
  const isPicked = (s: Service) => p.picked?.service === s.id;
  const backHref = `/${b.handle}${p.trail.replace(/^&/, "?")}`;
  const src = p.photoSrc ?? photoUrl;
  const products = pb.products ?? [];
  const reviews = pb.reviews ?? [];
  const rs = reviewStats(reviews);
  return { src, b, staff, services, photos, solo, title, sub, pro, avatar, cover, thumb, first, slots, nextText, bookingSoon, where, policies, socials, svcHref, isPicked, backHref, products, reviews, rs };
}

function Avatar({ path, name, className, src = photoUrl }: { path: string | null | undefined; name: string; className: string; src?: (p: string) => string }) {
  return path ? <img className={className} src={src(path)} alt={name} /> : <div className={`${className} bp-mono`} aria-hidden="true">{initials(name)}</div>;
}

function Foot({ pro }: { pro: string }) {
  return (
    <footer className="bp-foot">
      <b>SideKick</b>
      <span>Booked with SideKick. No account needed and no booking fee. The price you see is the price you pay {pro}.</span>
      <span><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link></span>
    </footer>
  );
}

function Policies({ items, notes }: { items: { title: string; text: string }[]; notes: string[] }) {
  const icons = [Ico.card, Ico.cal, Ico.clock];
  return (
    <div className="bp-card">
      {items.map((it, i) => (
        <div key={it.title} className="bp-pol">{icons[i] ?? Ico.info}<div><b>{it.title}</b><span>{it.text}</span></div></div>
      ))}
      {notes.map((n, i) => (
        <div key={i} className="bp-pol">{Ico.info}<div><span className="ink">{n}</span></div></div>
      ))}
    </div>
  );
}

function WorkTile({ ph, href, name, src = photoUrl }: { ph: Photo; href: string | null; name: string; src?: (p: string) => string }) {
  const img = <img src={src(ph.path)} alt={ph.caption || `Work by ${name}`} loading="lazy" />;
  return href ? (
    <Link href={href} className="bp-ph" aria-label={`Book this look${ph.caption ? `: ${ph.caption}` : ""}`}>{img}{ph.caption && <span className="bp-tag">{ph.caption}</span>}</Link>
  ) : (
    <div className="bp-ph">{img}{ph.caption && <span className="bp-tag">{ph.caption}</span>}</div>
  );
}

/** Things the pro sells. Clients add them when they book and pay at the visit. */
function Shelf({ products, pro, src }: { products: Product[]; pro: string; src: (p: string) => string }) {
  return (
    <>
      <div className="bp-shelf">
        {products.map((pr) => (
          <div key={pr.id} className="bp-prod">
            {pr.photo_path ? <img src={src(pr.photo_path)} alt={pr.name} loading="lazy" /> : <div className="bp-prod-blank" aria-hidden="true">{initials(pr.name)}</div>}
            <b>{pr.name}</b>
            {pr.description && <span className="bp-d">{pr.description}</span>}
            <em>{money(pr.price_cents)}</em>
          </div>
        ))}
      </div>
      <p className="bp-mut sm" style={{ margin: "8px 0 0" }}>Add any of these when you book and {pro} will have it ready. You pay at your visit.</p>
    </>
  );
}

const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

function ReviewCard({ r, pro, sample }: { r: Review; pro: string; sample?: boolean }) {
  return (
    <div className="bp-rev">
      <div className="bp-stars" aria-label={`${r.rating} out of 5 stars`}>{stars(r.rating)}</div>
      {r.body && <p>{r.body}</p>}
      <span className="bp-mut sm">{r.author || "Client"} · {sample ? "Sample review" : "Verified visit"}{r.service_name ? ` · ${r.service_name}` : ""} · {monthYear(r.visited_at ?? r.created_at)}</span>
      {r.reply && <div className="bp-reply"><b>{pro} replied</b>{r.reply}</div>}
    </div>
  );
}

/** Reviews from clients who booked and showed up. All of them, newest first (none are picked or hidden for being negative). */
function Reviews({ reviews, rs, pro, sample }: { reviews: Review[]; rs: { count: number; avg: number }; pro: string; sample?: boolean }) {
  const first = reviews.slice(0, REVIEWS_SHOWN);
  const more = reviews.slice(REVIEWS_SHOWN);
  return (
    <>
      <div className="bp-score">
        <strong>{rs.avg.toFixed(1)}</strong>
        <div><div className="bp-stars" aria-hidden="true">{stars(rs.avg)}</div><span className="bp-mut sm">{sample ? `${rs.count} sample review${rs.count === 1 ? "" : "s"}` : `${rs.count} review${rs.count === 1 ? "" : "s"}, all from booked clients`}</span></div>
      </div>
      {sample && <p className="bp-sample">Sample reviews, written for this example page. On a real page, only clients who booked and showed up can leave a review.</p>}
      {first.map((r) => <ReviewCard key={r.id} r={r} pro={pro} sample={sample} />)}
      {more.length > 0 && (
        <details className="bp-more">
          <summary>Show all {reviews.length} reviews</summary>
          {more.map((r) => <ReviewCard key={r.id} r={r} pro={pro} sample={sample} />)}
        </details>
      )}
    </>
  );
}

export function ProPage(p: ProPageProps) {
  return p.st.layout === "website" ? <Website {...p} /> : p.st.layout === "lookbook" ? <Lookbook {...p} /> : <Signature {...p} />;
}

/* ---------- Signature: cover + profile, service menu first ---------- */
function Signature(p: ProPageProps) {
  const x = parts(p);
  const { st } = p;
  const look = (ph: Photo) => {
    const s = x.services.find((s) => s.id === ph.service_id);
    return s ? x.svcHref(s) : null;
  };
  return (
    <div className="bp-sig">
      <div className="bp-cover">
        {x.cover ? <img src={x.src(x.cover)} alt={`Work by ${x.title}`} /> : <div className="bp-cover-blank" aria-hidden="true" />}
        {!x.solo && <Link className="bp-chip" href={x.backHref}>‹ Everyone</Link>}
      </div>
      <div className="bp-id">
        <Avatar path={x.avatar} name={x.staff.name} className="bp-av" src={x.src} />
        <h1>{x.title}</h1>
        {x.sub && <p className="bp-with">{x.sub}</p>}
        {st.tagline && <p className="bp-tl">{st.tagline}</p>}
        <div className="bp-meta">
          {x.where && <span>{Ico.pin}{x.where}</span>}
          {x.bookingSoon && <span className="bp-open"><i />Booking this week</span>}
          {x.rs.count > 0 && <a className="bp-rate" href="#reviews">★ {x.rs.avg.toFixed(1)} ({x.rs.count})</a>}
        </div>
        <div className="bp-acts">
          <a className="bp-btn" href="#services">Book now</a>
          {st.instagram && <a className="bp-rnd" href={`https://instagram.com/${st.instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram">{Ico.ig}</a>}
          {x.b.phone && <a className="bp-rnd" href={`sms:${x.b.phone}`} aria-label={`Text ${x.pro}`}>{Ico.msg}</a>}
        </div>
      </div>
      {x.slots.length > 0 && (
        <div className="bp-next">
          <b>Next openings{x.services.length > 1 ? ` · ${x.first.name}` : ""}</b>
          <div className="bp-slots">
            {x.slots.map((s) => (
              <Link key={s.t} className="bp-slot" href={s.href}><span>{dayLabel(p.soon!.day, p.today)}</span><strong>{fmtTime(s.t)}</strong></Link>
            ))}
          </div>
        </div>
      )}
      <nav className="bp-tabs" aria-label="Sections">
        <a href="#services">Services</a>
        {x.photos.length > 0 && <a href="#work">Work</a>}
        {x.products.length > 0 && <a href="#shop">Shop</a>}
        {x.rs.count > 0 && <a href="#reviews">Reviews</a>}
        <a href="#about">About</a>
        <a href="#policies">Policies</a>
      </nav>
      <section className="bp-sec" id="services">
        <h2>Services</h2>
        {x.services.length === 0 && <p className="bp-mut">No services listed yet.</p>}
        {groupServices(x.services).map((g) => (
          <div key={g.name || "_"}>
            {g.name && <div className="bp-cat">{g.name}</div>}
            {g.items.map((s) => {
              const t = x.thumb(s);
              return (
                <Link key={s.id} className={`bp-svc${x.isPicked(s) ? " picked" : ""}`} href={x.svcHref(s)}>
                  {t && <img className="bp-th" src={x.src(t)} alt="" loading="lazy" />}
                  <span className="bp-t">
                    <b>{s.name}{x.isPicked(s) && <span className="bp-pick">Your pick</span>}</b>
                    {s.description && <span className="bp-d">{s.description}</span>}
                    <small>{fmtDuration(s.duration_min)} · <em>{money(s.price_cents)}</em>{p.payNote(s)}</small>
                  </span>
                  <span className="bp-add" aria-hidden="true">+</span>
                </Link>
              );
            })}
          </div>
        ))}
      </section>
      {x.photos.length > 0 && (
        <section className="bp-sec" id="work">
          <h2>The work</h2>
          {x.photos.some((ph) => ph.service_id) && <p className="bp-mut sm">Tap a photo to book that look.</p>}
          <div className="bp-grid">
            {x.photos.map((ph) => <WorkTile key={ph.id} ph={ph} href={look(ph)} name={x.staff.name} src={x.src} />)}
          </div>
        </section>
      )}
      {x.products.length > 0 && (
        <section className="bp-sec" id="shop">
          <h2>Shop</h2>
          <Shelf products={x.products} pro={x.pro} src={x.src} />
        </section>
      )}
      {x.rs.count > 0 && (
        <section className="bp-sec" id="reviews">
          <h2>Reviews</h2>
          <Reviews reviews={x.reviews} rs={x.rs} pro={x.pro} sample={p.sample} />
        </section>
      )}
      <section className="bp-sec" id="about">
        <h2>About {x.pro}</h2>
        {st.bio && <p className="bp-bio">{st.bio}</p>}
        {x.socials.length > 0 && (
          <div className="bp-soc">
            {x.socials.map((s) => <a key={s.k} href={s.href} target="_blank" rel="noreferrer">{Ico[s.k]}{s.label}</a>)}
          </div>
        )}
        {x.b.phone && <p className="bp-mut sm">Questions? Call or text <a href={`tel:${x.b.phone}`}>{x.b.phone}</a>.</p>}
      </section>
      <section className="bp-sec" id="policies">
        <h2>Good to know</h2>
        <Policies items={x.policies} notes={st.goodToKnow} />
      </section>
      <section className="bp-sec">
        <h2>Hours{x.where ? " & location" : ""}</h2>
        <div className="bp-card">
          {hoursRows(p.pb.hours).map((r) => (
            <div key={r.day} className="bp-hrs"><span>{r.day}</span><span className={r.text === "Closed" ? "bp-mut" : ""}>{r.text}</span></div>
          ))}
        </div>
        {x.where && <p className="bp-mut sm bp-where">{Ico.pin}{x.where}</p>}
      </section>
      <Foot pro={x.pro} />
      <div className="bp-bar">
        <a href="#services">
          <span><b>Book with {x.pro}</b>{x.nextText ? `Next opening ${x.nextText}` : "Pick a service to see times"}</span>
          <i>Choose</i>
        </a>
      </div>
    </div>
  );
}

/* ---------- Lookbook: photo-first ---------- */
function Lookbook(p: ProPageProps) {
  const x = parts(p);
  const { st } = p;
  const words = x.title.trim().split(/\s+/);
  const [l1, l2] = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [x.title, ""];
  const slides = [x.cover, ...x.photos.map((ph) => ph.path).filter((ph) => ph !== x.cover)].filter(Boolean).slice(0, 5) as string[];
  const feat = x.services.filter((s) => x.thumb(s)).slice(0, 6);
  const rest = x.services.filter((s) => !feat.includes(s));
  const quote = st.bio ? (st.bio.match(/^[^.!?]+[.!?]/)?.[0] ?? st.bio).trim() : "";
  const look = (ph: Photo) => {
    const s = x.services.find((s) => s.id === ph.service_id);
    return s ? x.svcHref(s) : null;
  };
  return (
    <div className="bp-lb">
      <div className="bp-hero">
        {slides.length ? (
          <div className="bp-slides">{slides.map((s, i) => <img key={s} src={x.src(s)} alt={`Work by ${x.title}, photo ${i + 1} of ${slides.length}`} loading={i ? "lazy" : "eager"} />)}</div>
        ) : (
          <div className="bp-cover-blank" aria-hidden="true" />
        )}
        <div className="bp-top">
          {!x.solo ? <Link className="bp-chip" href={x.backHref}>‹ Everyone</Link> : <span />}
          {st.instagram && <a className="bp-chip" href={`https://instagram.com/${st.instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram">{Ico.ig}</a>}
        </div>
        <div className="bp-htxt">
          {(st.tagline || p.pb.business.city) && <div className="bp-kick">{[st.tagline.split(/[·|,]/)[0]?.trim(), p.pb.business.city].filter(Boolean).join(" · ")}</div>}
          <h1>{l1}{l2 && <><br /><i>{l2}</i></>}</h1>
          <div className="bp-hline">
            {x.sub && <span>{x.sub}</span>}
            {x.nextText && <span>Next: {x.nextText}</span>}
            {x.rs.count > 0 && <a href="#reviews">★ {x.rs.avg.toFixed(1)} ({x.rs.count})</a>}
          </div>
          {slides.length > 1 && <div className="bp-dots" aria-hidden="true">{slides.map((s, i) => <i key={s} className={i ? "" : "on"} />)}</div>}
        </div>
      </div>
      {quote && <p className="bp-quote">&ldquo;{quote.replace(/[.!?]$/, "")}.&rdquo;</p>}
      <div className="bp-sh" id="services"><h2>Book a service</h2><span>{x.services.length} service{x.services.length === 1 ? "" : "s"}</span></div>
      {feat.length > 0 && (
        <div className="bp-rail">
          {feat.map((s) => (
            <Link key={s.id} className={`bp-sc${x.isPicked(s) ? " picked" : ""}`} href={x.svcHref(s)}>
              <img src={x.src(x.thumb(s)!)} alt="" loading="lazy" />
              <b>{s.name}{x.isPicked(s) && <span className="bp-pick">Your pick</span>}</b>
              <span><small>{fmtDuration(s.duration_min)}</small><em>{money(s.price_cents)}</em></span>
            </Link>
          ))}
        </div>
      )}
      {rest.length > 0 && (
        <div className="bp-list">
          {groupServices(rest).map((g) => (
            <div key={g.name || "_"}>
              {g.name && <div className="bp-cat">{g.name}</div>}
              {g.items.map((s) => (
                <Link key={s.id} className={`bp-li${x.isPicked(s) ? " picked" : ""}`} href={x.svcHref(s)}>
                  <span><b>{s.name}{x.isPicked(s) && <span className="bp-pick">Your pick</span>}</b>{s.description && <small>{s.description}</small>}<small>{fmtDuration(s.duration_min)}{p.payNote(s)}</small></span>
                  <em>{money(s.price_cents)}</em>
                </Link>
              ))}
            </div>
          ))}
        </div>
      )}
      {x.services.length === 0 && <p className="bp-mut bp-pad">No services listed yet.</p>}
      {x.photos.length > 0 && (
        <>
          <div className="bp-sh" id="work"><h2>The work</h2><span>{x.photos.length} photo{x.photos.length === 1 ? "" : "s"}</span></div>
          <div className="bp-mas">{x.photos.map((ph) => <WorkTile key={ph.id} ph={ph} href={look(ph)} name={x.staff.name} src={x.src} />)}</div>
        </>
      )}
      {x.products.length > 0 && (
        <>
          <div className="bp-sh" id="shop"><h2>Shop</h2><span>{x.products.length} item{x.products.length === 1 ? "" : "s"}</span></div>
          <div className="bp-pad"><Shelf products={x.products} pro={x.pro} src={x.src} /></div>
        </>
      )}
      <div className="bp-meet" id="about">
        <div className="bp-row">
          <Avatar path={x.avatar} name={x.staff.name} className="bp-av sm" src={x.src} />
          <div><h3>Meet {x.pro}</h3>{x.where && <span className="bp-mut sm">{x.where}</span>}</div>
        </div>
        {st.bio && <p>{st.bio}</p>}
        {x.socials.length > 0 && (
          <div className="bp-soc">{x.socials.map((s) => <a key={s.k} href={s.href} target="_blank" rel="noreferrer">{Ico[s.k]}{s.label}</a>)}</div>
        )}
      </div>
      {x.rs.count > 0 && (
        <>
          <div className="bp-sh" id="reviews"><h2>Reviews</h2></div>
          <div className="bp-pad"><Reviews reviews={x.reviews} rs={x.rs} pro={x.pro} sample={p.sample} /></div>
        </>
      )}
      <div className="bp-sh" id="policies"><h2>Before you book</h2></div>
      <div className="bp-pad"><Policies items={x.policies} notes={st.goodToKnow} /></div>
      <div className="bp-sh"><h2>Find {x.pro}</h2></div>
      <div className="bp-two">
        <div className="bp-box">
          <b>Hours</b>
          {hoursRows(p.pb.hours).map((r) => <p key={r.day}><span>{r.day}</span><span className={r.text === "Closed" ? "bp-mut" : ""}>{r.text.replace(/ – /, "–")}</span></p>)}
        </div>
        <div className="bp-box">
          <b>Where</b>
          <p className="bp-blk">{x.where || "Ask when you book"}</p>
          {x.b.phone && <p className="bp-blk bp-mut">Call or text <a href={`tel:${x.b.phone}`}>{x.b.phone}</a></p>}
        </div>
      </div>
      <Foot pro={x.pro} />
      <a className="bp-fab" href="#services">Book with {x.pro} →</a>
    </div>
  );
}

/* ---------- Website: a small site with a full-screen home photo and a menu ---------- */
function Website(p: ProPageProps) {
  const x = parts(p);
  const { st } = p;
  const site = st.site;
  const name = site.name || x.title;
  const sub = site.sub || [st.tagline.split(/[·|,]/)[0]?.trim(), x.b.city].filter(Boolean).join(" · ");
  const show = (k: (typeof site.hidden)[number]) => !site.hidden.includes(k);
  const look = (ph: Photo) => {
    const s = x.services.find((s) => s.id === ph.service_id);
    return s ? x.svcHref(s) : null;
  };
  const about = show("about") && (!!st.bio || !!x.avatar || x.socials.length > 0);
  const items = [
    about && { id: "about", label: "About" },
    { id: "services", label: "Services" },
    show("portfolio") && x.photos.length > 0 && { id: "portfolio", label: "Portfolio" },
    show("shop") && x.products.length > 0 && { id: "shop", label: "Shop" },
    show("reviews") && x.rs.count > 0 && { id: "reviews", label: "Reviews" },
    show("contact") && { id: "contact", label: "Contact" },
  ].filter(Boolean) as { id: string; label: string }[];
  const has = (id: string) => items.some((i) => i.id === id);
  const socials = [
    st.instagram && { k: "ig", href: `https://instagram.com/${st.instagram}`, label: "Instagram", icon: Ico.ig },
    st.facebook && { k: "fb", href: `https://www.facebook.com/${st.facebook}`, label: "Facebook", icon: Ico.fb },
    st.tiktok && { k: "tt", href: `https://www.tiktok.com/@${st.tiktok}`, label: "TikTok", icon: Ico.tt },
    st.website && { k: "web", href: st.website, label: websiteLabel(st.website), icon: Ico.web },
  ].filter(Boolean) as { k: string; href: string; label: string; icon: React.ReactNode }[];
  return (
    <div className={`ws ws-f-${site.font} ws-b-${site.button} ${SITE_FONT_VARS}`} id="top">
      <SiteMenu name={name} items={items} socials={socials} back={x.solo ? undefined : x.backHref} />
      <section className="ws-home">
        {x.cover ? <img src={x.src(x.cover)} alt={`Work by ${x.title}`} /> : <div className="bp-cover-blank" aria-hidden="true" />}
        <div className="ws-mid">
          <a className="ws-book" href="#services">Book now</a>
          {x.nextText && <span className="ws-next">Next opening {x.nextText}</span>}
        </div>
        {sub && <p className="ws-sub">{sub}</p>}
      </section>

      {has("about") && (
        <section className="ws-sec" id="about">
          <h2>About</h2>
          {x.avatar && <img className="ws-av" src={x.src(x.avatar)} alt={x.staff.name} />}
          {st.bio && <p className="ws-p">{st.bio}</p>}
          {x.where && <p className="ws-mut">{x.where}</p>}
          {socials.length > 0 && (
            <div className="ws-soc">{socials.map((s) => <a key={s.k} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label}>{s.icon}</a>)}</div>
          )}
        </section>
      )}

      <section className="ws-sec" id="services">
        <h2>Services</h2>
        {x.services.length === 0 && <p className="ws-mut">No services listed yet.</p>}
        {groupServices(x.services).map((g) => (
          <div key={g.name || "_"}>
            {g.name && <div className="ws-cat">{g.name}</div>}
            {g.items.map((s) => (
              <Link key={s.id} className={`ws-svc${x.isPicked(s) ? " picked" : ""}`} href={x.svcHref(s)}>
                <span>
                  <b>{s.name}</b>
                  {s.description && <small>{s.description}</small>}
                  <small>{fmtDuration(s.duration_min)} · {money(s.price_cents)}{p.payNote(s)}</small>
                </span>
                <i>{x.isPicked(s) ? "Your pick" : "Book"}</i>
              </Link>
            ))}
          </div>
        ))}
        <div className="ws-pol"><Policies items={x.policies} notes={st.goodToKnow} /></div>
      </section>

      {has("portfolio") && (
        <section className="ws-sec" id="portfolio">
          <h2>Portfolio</h2>
          {x.photos.some((ph) => ph.service_id) && <p className="ws-mut ws-c">Tap a photo to book that look.</p>}
          <div className="ws-grid">{x.photos.map((ph) => <WorkTile key={ph.id} ph={ph} href={look(ph)} name={x.staff.name} src={x.src} />)}</div>
        </section>
      )}

      {has("shop") && (
        <section className="ws-sec" id="shop">
          <h2>Shop</h2>
          <Shelf products={x.products} pro={x.pro} src={x.src} />
        </section>
      )}

      {has("reviews") && (
        <section className="ws-sec" id="reviews">
          <h2>Reviews</h2>
          <Reviews reviews={x.reviews} rs={x.rs} pro={x.pro} sample={p.sample} />
        </section>
      )}

      {has("contact") && (
        <section className="ws-sec" id="contact">
          <h2>Contact</h2>
          <div className="ws-hrs">
            {hoursRows(p.pb.hours).map((r) => <p key={r.day}><span>{r.day}</span><span className={r.text === "Closed" ? "ws-mut" : ""}>{r.text}</span></p>)}
          </div>
          <p className="ws-p ws-c">{x.where || "Location shared when you book"}</p>
          {x.b.phone && <p className="ws-p ws-c">Call or text <a href={`tel:${x.b.phone}`}>{x.b.phone}</a></p>}
          <div className="ws-c"><a className="ws-book dark" href="#services">Book now</a></div>
        </section>
      )}
      <Foot pro={x.pro} />
    </div>
  );
}
