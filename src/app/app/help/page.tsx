import { BackLink } from "@/components/BackLink";
import Link from "next/link";
import type { Metadata } from "next";
import { requireBusiness } from "@/lib/data";
import { FAQ, SUPPORT_EMAIL, SUPPORT_INSTAGRAM, SUPPORT_INSTAGRAM_URL } from "@/lib/support";
import { SupportForm } from "@/components/SupportForm";

export const metadata: Metadata = { title: "Help & support" };

export default async function HelpPage() {
  const { user } = await requireBusiness();
  return (
    <div className="pad">
      <BackLink href="/app/settings" label="Settings" smart />
      <h1>Help &amp; support</h1>
      <p className="mut">Stuck, or have an idea? We&rsquo;re real people and we read everything.</p>

      <div className="menu mt16">
        <a href={SUPPORT_INSTAGRAM_URL} target="_blank" rel="noreferrer">
          <span className="t"><b>DM us on Instagram</b><span>@{SUPPORT_INSTAGRAM} · fastest way to reach us</span></span>
          <span className="chev" aria-hidden="true">›</span>
        </a>
        {SUPPORT_EMAIL && (
          <a href={`mailto:${SUPPORT_EMAIL}`}>
            <span className="t"><b>Email us</b><span>{SUPPORT_EMAIL}</span></span>
            <span className="chev" aria-hidden="true">›</span>
          </a>
        )}
      </div>

      <h3 className="grp" id="message">Send us a message</h3>
      <div className="card">
        <SupportForm email={user.email ?? ""} />
      </div>

      <h3 className="grp">Common questions</h3>
      <div className="card faq">
        {FAQ.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p className="sm">{f.a}</p>
            {f.link && <p className="sm"><Link href={f.link.href}>{f.link.label} ›</Link></p>}
          </details>
        ))}
      </div>
      <div style={{ height: 24 }} />
    </div>
  );
}
