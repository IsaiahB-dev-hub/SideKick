import { myLinkPath, requireBusiness } from "@/lib/data";
import { TabBar } from "@/components/TabBar";
import { Logo } from "@/components/Logo";
import Link from "next/link";
import { canTakeBookings } from "@/lib/access";

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const { business, me, isOwner } = await requireBusiness();
  const locked = !canTakeBookings(business);
  return (
    <div className="app shell">
      <header className="top">
        <Logo href="/app" />
        <span className="sp" />
        <a className="btn ghost sm" href={myLinkPath(business, me)} target="_blank" rel="noreferrer">My booking page</a>
        <Link className="gear" href="/app/settings" aria-label="Settings" title="Settings">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
        </Link>
      </header>
      {locked && (
        <div className="card locked" role="status">
          {isOwner ? (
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
