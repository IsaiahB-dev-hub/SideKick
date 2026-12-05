import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { loadServicesAndHours } from "@/lib/pro-data";
import { setupFromBusiness } from "@/lib/setup-initial";
import { siteUrl } from "@/lib/env";
import { SetupWizard } from "@/components/SetupWizard";

const SECTIONS: Record<string, number> = { shop: 0, services: 1, hours: 2, deposits: 3 };

export default async function EditSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const step = SECTIONS[section];
  if (step === undefined) notFound();
  const { supabase, business, me, isOwner } = await requireBusiness();
  // Barbers edit only their own services and hours.
  if (!isOwner && section !== "services" && section !== "hours") notFound();
  const { services, hours } = await loadServicesAndHours(supabase, me.id);
  return <SetupWizard initial={setupFromBusiness(business, services, hours)} siteHost={new URL(siteUrl()).host} editStep={step} />;
}
