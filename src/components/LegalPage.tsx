import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BackLink } from "@/components/BackLink";
import { businessLine, LEGAL } from "@/lib/legal";

/** Shared shell for /terms and /privacy. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="app">
      <header className="top">
        <Logo />
      </header>
      <main className="pad legal">
        <BackLink href="/" label="Home" smart />
        <h1>{title}</h1>
        <p className="mut sm">Last updated {LEGAL.updated}</p>
        {children}
        <p className="foot mut legal-links">
          <Link href="/">Home</Link> · <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> ·{" "}
          <Link href="/privacy/request">Privacy request</Link> ·{" "}
          <a href={`https://instagram.com/${LEGAL.instagram}`} target="_blank" rel="noreferrer">Instagram @{LEGAL.instagram}</a>
        </p>
        <p className="mut sm">{businessLine()}</p>
      </main>
    </div>
  );
}

/** How to reach us, from whatever contact details are filled in. */
export function ContactLines() {
  return (
    <ul>
      <li>Privacy requests: <Link href="/privacy/request">privacy request form</Link> (no account needed)</li>
      <li>In the app: <Link href="/app/help">Help &amp; support</Link> (sign in, then send us a message)</li>
      {LEGAL.supportEmail && (
        <li>Email: <a href={`mailto:${LEGAL.supportEmail}`}>{LEGAL.supportEmail}</a></li>
      )}
      <li>Instagram: DM <a href={`https://instagram.com/${LEGAL.instagram}`}>@{LEGAL.instagram}</a></li>
      {LEGAL.mailingAddress && <li>Mail: {LEGAL.mailingAddress}</li>}
    </ul>
  );
}
