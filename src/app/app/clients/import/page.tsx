import { BackLink } from "@/components/BackLink";
import type { Metadata } from "next";
import { requireBusiness } from "@/lib/data";
import { ClientImport } from "@/components/ClientImport";

export const metadata: Metadata = { title: "Import clients" };

/** Where to find the export in the apps pros usually switch from. Menus move around, so keep it short. */
const HOW: [string, React.ReactNode][] = [
  ["Booksy", <>On a computer, sign in to Booksy Biz and open <b>Customers</b> (or <b>Clients</b>). Click <b>Export</b> to download the list.</>],
  ["Square Appointments", <>In your Square Dashboard, go to <b>Customers</b> &rsaquo; <b>Directory</b>. Click <b>Import / Export</b>, then <b>Export customers</b>.</>],
  ["Vagaro", <>On a computer, go to <b>Reports</b> &rsaquo; <b>Customer List</b> and click <b>Run Report</b>. Click <b>Export</b> and pick <b>Excel</b> or <b>CSV</b>. Only the account owner can do this.</>],
  ["Fresha, GlossGenius, Schedulicity and others", <>Look in your <b>Clients</b> page or settings for <b>Export</b>. If your app can&rsquo;t export, any spreadsheet with names and phone numbers works, even one you type up in Google Sheets.</>],
];

export default async function ImportClientsPage() {
  await requireBusiness();
  return (
    <div className="pad">
      <BackLink href="/app/clients" label="Clients" smart />
      <h1>Bring your clients</h1>
      <p className="mut sm">Moving from another booking app? Download your client list there, then add it here in one step. Names, phone numbers, emails and notes come over.</p>

      <details className="how card mt16">
        <summary>How to download your list</summary>
        <ol>
          {HOW.map(([app, how]) => (
            <li key={app}><b>{app}:</b> {how}</li>
          ))}
        </ol>
        <p className="mut sm" style={{ margin: 0 }}>Menus can look a little different. If you&rsquo;re stuck, search your app&rsquo;s help for &ldquo;export clients&rdquo;.</p>
      </details>

      <ClientImport />
      <div style={{ height: 24 }} />
    </div>
  );
}
