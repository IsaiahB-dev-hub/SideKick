import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { loadTeam, myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { canTakeBookings, isSubscribed } from "@/lib/access";
import { plansOpen, plansOpenLabel } from "@/lib/launch";
import { FOUNDER_OFFER_OPEN } from "@/lib/founders";
import { loadFounderStatus } from "@/lib/founders-server";
import { firstMoves, welcomeStillOpen } from "@/lib/welcome";
import { firstName } from "@/lib/text";
import { WelcomeView } from "@/components/WelcomeView";
import { showSetupOffer } from "@/lib/setup-orders";

export const metadata: Metadata = { title: "Welcome to SideKick" };

/** The one-time celebration right after a pro finishes setup (or joins a team). */
export default async function Welcome() {
  const { supabase, business: b, me, isOwner } = await requireBusiness();
  // Only right after setup. Later visits go straight to the calendar.
  if (!welcomeStillOpen(isOwner ? b.onboarded_at : (me.joined_at ?? me.created_at))) redirect("/app");

  const link = `${siteUrl()}${myLinkPath(b, me)}`;
  const opensOn = plansOpen() ? null : plansOpenLabel();
  const locked = !canTakeBookings(b);
  const usesShopStripe = !isOwner && b.payments_mode === "shop";
  const payer = isOwner ? b : me;

  const [{ count: photos }, { count: clients }, team, founder, setupOffer] = await Promise.all([
    supabase.from("photos").select("id", { count: "exact", head: true }).eq("staff_id", me.id),
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("business_id", b.id),
    isOwner ? loadTeam(supabase, b.id) : Promise.resolve([]),
    isOwner && FOUNDER_OFFER_OPEN && !isSubscribed(b) ? loadFounderStatus(b.id) : Promise.resolve(null),
    showSetupOffer(b, isOwner),
  ]);
  const moves = firstMoves({
    isOwner,
    photos: photos ?? 0,
    hasAvatar: Boolean(me.avatar_path ?? (isOwner ? b.avatar_path : null)),
    clients: clients ?? 0,
    stripeReady: payer.stripe_payments_status === "active",
    usesShopStripe,
    teamSize: team.length,
  });
  return (
    <WelcomeView
      name={firstName(isOwner ? b.pro_name : me.name) || "friend"}
      businessName={b.business_name}
      isOwner={isOwner}
      link={link}
      opensOn={locked ? opensOn : null}
      plansCard={isOwner ? opensOn : null}
      founder={founder}
      moves={moves}
      setupOffer={setupOffer}
    />
  );
}
