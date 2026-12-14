/* eslint-disable @next/next/no-img-element -- photos come from Supabase Storage at a per-project address */
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { loadPublicBusiness, loadPublicShop } from "@/lib/booking";
import { createAdminClient } from "@/lib/supabase/admin";
import { BookingFlow, dmTrail, type BookingSearch } from "@/components/BookingFlow";
import { isSupabaseConfigured } from "@/lib/env";
import { money } from "@/lib/money";
import { firstName, initials } from "@/lib/text";
import { photoUrl } from "@/lib/photos";
import { canTakeBookings } from "@/lib/access";
import { BookingPaused } from "@/components/BookingPaused";
import { pageStyle } from "@/lib/page-style";

type Params = { handle: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { handle } = await params;
  if (!isSupabaseConfigured || !/^[a-z0-9-]{2,30}$/i.test(handle)) return {};
  const shop = await loadPublicShop(handle);
  if (!shop) return { title: "Not found" };
  const b = shop.business;
  const who = shop.team.length > 1 ? `${shop.team.length} pros` : b.pro_name;
  const description = `Book online with ${who}${b.city ? " in " + b.city : ""}.`;
  // Website layout: the tab reads like a real site, e.g. "Dre Cuts | Barber in Phoenix, AZ".
  const owner = shop.team.length <= 1 ? shop.team[0] : undefined;
  if (owner?.page_layout === "website") {
    const st = pageStyle(owner);
    const craft = st.tagline.split(/[·|,]/)[0]?.trim();
    const where = craft && b.city ? `${craft} in ${b.city}` : craft || b.city;
    return { title: { absolute: `${st.site.name || b.business_name}${where ? ` | ${where}` : ""}` }, description };
  }
  return { title: `Book with ${b.business_name}`, description };
}

export default async function ShopPage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<BookingSearch> }) {
  const { handle } = await params;
  const sp = await searchParams;
  if (!isSupabaseConfigured || !/^[a-z0-9-]{2,30}$/i.test(handle)) notFound();
  const db = createAdminClient();
  const shop = await loadPublicShop(handle, db);
  if (!shop) notFound();

  // A solo pro's link goes straight to booking. So does an old link that names a service.
  if (shop.team.length <= 1 || sp.service) {
    let slug: string | null = null;
    if (sp.service && shop.team.length > 1) {
      const { data } = await db.from("services").select("staff_id").eq("id", sp.service).eq("business_id", shop.business.id).maybeSingle();
      slug = shop.team.find((t) => t.id === data?.staff_id)?.slug ?? null;
    }
    const pb = await loadPublicBusiness(handle, slug, db);
    if (!pb) notFound();
    return <BookingFlow pb={pb} sp={sp} />;
  }

  // Shop page: pick a barber.
  const b = shop.business;
  if (!canTakeBookings(b)) return <BookingPaused b={b} />;
  const { data: prices } = await db.from("services").select("staff_id, price_cents").eq("business_id", b.id).eq("active", true);
  const from = (id: string) => {
    const p = (prices ?? []).filter((r) => r.staff_id === id).map((r) => r.price_cents as number);
    return p.length ? Math.min(...p) : null;
  };
  return (
    <div className="app">
      <section className="hero">
        {b.avatar_path ? (
          <img className="avatar-img" src={photoUrl(b.avatar_path)} alt={b.business_name} width={72} height={72} />
        ) : (
          <div className="av">{initials(b.business_name)}</div>
        )}
        <h1>{b.business_name}</h1>
        <p>{b.city ? `${b.city} · ` : ""}{shop.team.length} pros</p>
      </section>
      <section className="pad">
        <h2>Who are you booking with?</h2>
        <div className="list">
          {shop.team.map((t) => {
            const pic = t.avatar_path ?? (t.role === "owner" ? b.avatar_path : null);
            const low = from(t.id);
            return (
              <Link key={t.id} className="svc barber" href={`/${b.handle}/${t.slug}${dmTrail(sp).replace(/^&/, "?")}`}>
                {pic ? <img className="bav" src={photoUrl(pic)} alt="" width={48} height={48} /> : <span className="bav">{initials(t.name)}</span>}
                <span className="sp"><b>{t.name}</b><span className="mut sm">{low !== null ? `From ${money(low)}` : "See services"}</span></span>
                <span className="go">Book {firstName(t.name)} ›</span>
              </Link>
            );
          })}
        </div>
        {b.phone && <p className="mut sm mt16">Questions? Call or text <a href={`tel:${b.phone}`}>{b.phone}</a>.</p>}
        <div className="foot"><Image src="/brand/icon-192.png" alt="SideKick" width={44} height={44} /></div>
        <p className="foot mut sm legal-links" style={{ marginTop: 0 }}><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link></p>
        <p className="foot mut" style={{ marginTop: 0 }}>Booked with SideKick. No account needed and no booking fee.</p>
      </section>
    </div>
  );
}
