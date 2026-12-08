import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/BackLink";
import { requireBusiness } from "@/lib/data";
import { DeleteAccountForm } from "@/components/DeleteAccountForm";

export const metadata: Metadata = { title: "Delete account" };

export default async function DeleteAccountPage() {
  const { business, isOwner } = await requireBusiness();
  const subscribed = ["active", "trialing", "past_due"].includes(business.subscription_status);
  return (
    <div className="pad">
      <BackLink href="/app/settings" label="Settings" />
      <h1>Delete my account</h1>
      {isOwner ? (
        <>
          <p>This deletes your login and <b>{business.business_name}</b> right away, including:</p>
          <ul className="sm">
            <li>your services, hours, photos and booking page</li>
            <li>your clients, their notes and every booking</li>
            <li>your team&rsquo;s access to this shop, if you have a team</li>
          </ul>
          {subscribed && <p className="sm"><b>Your SideKick plan stops now</b> and won&rsquo;t renew. Time already paid for isn&rsquo;t refunded.</p>}
          <p className="sm mut">
            Clients with upcoming bookings won&rsquo;t be told automatically, so let them know first. Deposits already taken stay in your own
            Stripe account, which you manage in Stripe. We keep payment and tax records the law asks us to keep, as our{" "}
            <Link href="/privacy">Privacy Policy</Link> explains.
          </p>
        </>
      ) : (
        <>
          <p>This deletes your login right away. You&rsquo;ll be taken off {business.business_name}&rsquo;s team.</p>
          <p className="sm mut">The shop keeps its own record of bookings you did there. Deposits already taken stay in your own Stripe account, if you connected one.</p>
        </>
      )}
      <p className="sm"><b>This can&rsquo;t be undone.</b></p>
      <DeleteAccountForm />
      <div style={{ height: 24 }} />
    </div>
  );
}
