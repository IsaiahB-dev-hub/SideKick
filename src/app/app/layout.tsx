import { myLinkPath, requireBusiness } from "@/lib/data";
import { TabBar } from "@/components/TabBar";
import { Logo } from "@/components/Logo";
import Link from "next/link";
import { cookies } from "next/headers";
import { canTakeBookings, isSubscribed } from "@/lib/access";
import { FounderBanner } from "@/components/FounderBanner";
import { FOUNDER_DISMISS_COOKIE, FOUNDER_OFFER_OPEN } from "@/lib/founders";
import { loadFounderStatus } from "@/lib/founders-server";
import { plansOpen, plansOpenLabel } from "@/lib/launch";
import { isNativeApp } from "@/lib/native-server";

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const { business, me, isOwner } = await requireBusiness();
  const locked = !canTakeBookings(business);
  // Before plans open, the notes say when instead of asking pros to pick a plan now.
  const opensOn = plansOpen() ? null : plansOpenLabel();
  // Founding spot banner: shop owners not on a paid plan yet, until they close it.
  const hidden = (await cookies()).get(FOUNDER_DISMISS_COOKIE)?.value === "1";
  // Inside the iPhone app: no plan offers or "pick a plan" buttons (Apple rule), and push alerts get switched on.
  const inApp = await isNativeApp();
  const founder = !inApp && isOwner && FOUNDER_OFFER_OPEN && !hidden && !isSubscribed(business) ? await loadFounderStatus(business.id) : null;
  return (
    <div className="app shell">
      <header className="top">
        <Logo href="/app" />
        <span className="sp" />
        <a className="btn ghost sm" href={myLinkPath(business, me)} target="_blank" rel="noreferrer">My booking page</a>
        <Link className="gear" href="/app/help" aria-label="Help and support" title="Help and support">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.3-2.5 3.8" /><path d="M12 17.2h.01" /></svg>
        </Link>
        <Link className="gear" href="/app/settings" aria-label="Settings" title="Settings">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
        </Link>
      </header>
      {founder && <FounderBanner status={founder} locked={locked} opensOn={opensOn} />}
      {locked && !founder && (
        <div className="card locked" role="status">
          {inApp ? (
            <><b>Online booking is off.</b> Clients can book once your SideKick plan is active.</>
          ) : isOwner && opensOn ? (
            <>
              <b>Plans open {opensOn}.</b> Set up your services, hours and photos now. Your booking page goes live once you pick a plan.{" "}
              <Link className="btn sm mt8" href="/app/settings#plan">See plans</Link>
            </>
          ) : isOwner ? (
            <>
              <b>Your booking page is off.</b> Clients can&rsquo;t book until you pick a plan.{" "}
              <Link className="btn sm mt8" href="/app/settings#plan">Pick a plan</Link>
            </>
          ) : (
            <><b>Online booking is off.</b> Clients can book once {business.business_name} picks a SideKick plan.</>
          )}
        </div>
      )}
      <main>{children}</main>
      <TabBar />
    </div>
  );
}
