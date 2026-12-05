import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { loadPublicBusiness } from "@/lib/booking";
import { BookingFlow, type BookingSearch } from "@/components/BookingFlow";
import { isSupabaseConfigured } from "@/lib/env";

type Params = { handle: string; barber: string };

const ok = (p: Params) => /^[a-z0-9-]{2,30}$/i.test(p.handle) && /^[a-z0-9-]{1,30}$/i.test(p.barber);

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  if (!isSupabaseConfigured || !ok(p)) return {};
  const pb = await loadPublicBusiness(p.handle, p.barber);
  if (!pb) return { title: "Not found" };
  return { title: `Book with ${pb.staff.name} at ${pb.business.business_name}`, description: `Book online with ${pb.staff.name}${pb.business.city ? " in " + pb.business.city : ""}.` };
}

/** One barber's own booking link: /shop-handle/barber. */
export default async function BarberPage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<BookingSearch> }) {
  const p = await params;
  const sp = await searchParams;
  if (!isSupabaseConfigured || !ok(p)) notFound();
  const pb = await loadPublicBusiness(p.handle, p.barber);
  if (!pb) notFound();
  return <BookingFlow pb={pb} sp={sp} />;
}
