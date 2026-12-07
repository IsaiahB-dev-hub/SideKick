import { BackLink } from "@/components/BackLink";
import Link from "next/link";
import type { Metadata } from "next";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { switchMessages } from "@/lib/switch-message";
import { SwitchMessages } from "@/components/SwitchMessages";

export const metadata: Metadata = { title: "Tell clients you moved" };

export default async function SwitchPage() {
  const { business: b, me } = await requireBusiness();
  const link = `${siteUrl()}${myLinkPath(b, me)}`;
  const messages = switchMessages({ pro: me.name || b.pro_name, shop: b.business_name, link });
  return (
    <div className="pad">
      <BackLink href="/app/grow" label="Grow" smart />
      <h1>Tell clients you moved</h1>
      <p className="mut sm">Ready-made messages with your booking link. Change the words if you like, then copy or share.</p>

      <SwitchMessages messages={messages} />

      <div className="card mt16">
        <b>Make the switch smooth</b>
        <ol className="sm" style={{ paddingLeft: 20, margin: "8px 0 0" }}>
          <li>Put your new link in your Instagram bio and Google profile.</li>
          <li><Link href="/app/clients/import">Import your client list</Link> so everyone&rsquo;s history is in one place.</li>
          <li>Add the next few weeks of appointments you already have to your SideKick calendar.</li>
          <li>Keep your old app until those appointments are done, then turn off booking there.</li>
        </ol>
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
