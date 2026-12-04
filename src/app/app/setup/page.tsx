import Link from "next/link";
import type { Metadata } from "next";
import { requireBusiness } from "@/lib/data";
import { loadServicesAndHours } from "@/lib/pro-data";
import { signOut } from "@/lib/actions/auth";
import { siteUrl } from "@/lib/env";
import { money } from "@/lib/money";
import { DAY_SHORT, fmtDuration, fmtShortTime } from "@/lib/time";
import { policyText } from "@/lib/types";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Setup" };

const PLAN_NAMES: Record<string, string> = Object.fromEntries(
  PLANS.map((p) => [p.id, p.monthly !== null ? `${p.name} · $${p.monthly}/month or $${p.yearly}/year` : `${p.name} · $${p.yearly}/year`]),
);

function Section({ title, edit, children }: { title: string; edit?: string; children: React.ReactNode }) {
  return (
    <div className="card mt16">
      <div className="row"><b>{title}</b><span className="sp" />{edit && <Link className="btn ghost sm" href={`/app/setup/${edit}`}>Edit</Link>}</div>
      <div className="mt8">{children}</div>
    </div>
  );
}

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { supabase, business: b } = await requireBusiness();
  const { saved } = await searchParams;
  const { services, hours } = await loadServicesAndHours(supabase, b.id);
  const byDay = new Map(hours.map((h) => [h.weekday, h]));
  const link = `${siteUrl()}/${b.handle}`;
  return (
    <div className="pad">
      <h1>Setup</h1>
      {saved && <p className="good" role="status">Saved.</p>}
      <Section title="Your booking link">
        <p className="sm" style={{ margin: 0 }}><b>{link.replace(/^https?:\/\//, "")}</b></p>
        <Link className="btn sm mt8" href="/app/share">Share link and QR code</Link>
      </Section>
      <Section title="Your shop" edit="shop">
        <div className="sm">{b.business_name} · {b.pro_name}</div>
        <div className="sm mut">{[b.city, b.phone, b.timezone.replace(/_/g, " ")].filter(Boolean).join(" · ")}</div>
      </Section>
      <Section title="Services" edit="services">
        <div className="list">
          {services.map((s) => (
            <div key={s.id}><span className="sp">{s.name}<br /><span className="mut sm">{fmtDuration(s.duration_min)} · rebook every {s.rebook_weeks} wk</span></span><b>{money(s.price_cents)}</b></div>
          ))}
        </div>
      </Section>
      <Section title="Hours" edit="hours">
        <div className="sm">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const h = byDay.get(d);
            return <div key={d} className="row"><span style={{ width: 44 }}>{DAY_SHORT[d]}</span><span className={h ? "" : "mut"}>{h ? `${fmtShortTime(h.open_min)} – ${fmtShortTime(h.close_min)}` : "Closed"}</span></div>;
          })}
          <div className="mut mt8">{b.buffer_minutes ? `${b.buffer_minutes} minute buffer between clients` : "No buffer between clients"}</div>
        </div>
      </Section>
      <Section title="Deposits and no-shows" edit="deposits">
        <div className="sm">{policyText(b)}</div>
        <div className="mut sm mt8">Payments switch on when Stripe is connected (coming next).</div>
      </Section>
      <Section title="Plan">
        <div className="sm">{PLAN_NAMES[b.plan]}</div>
        <div className="mut sm">We never take a percentage of your bookings. Billing arrives with payments.</div>
      </Section>
      <form action={signOut} className="mt24"><button className="btn ghost block">Sign out</button></form>
      <div style={{ height: 24 }} />
    </div>
  );
}
