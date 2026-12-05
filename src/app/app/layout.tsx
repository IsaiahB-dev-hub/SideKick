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
      </header>
      {locked && (
        <div className="card locked" role="status">
          {isOwner ? (
            <>
              <b>Your booking page is off.</b> Clients can&rsquo;t book until you pick a plan.{" "}
              <Link className="btn sm mt8" href="/app/setup#plan">Pick a plan</Link>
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
