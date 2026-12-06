import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LEGAL } from "@/lib/legal";

/** Shared shell for /terms and /privacy. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="app">
      <header className="top">
        <Logo />
      </header>
      <main className="pad legal">
        <h1>{title}</h1>
        <p className="mut sm">Last updated {LEGAL.updated}</p>
        {children}
        <p className="foot mut legal-links">
          <Link href="/">Home</Link> · <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> ·{" "}
          <a href={`https://instagram.com/${LEGAL.instagram}`} target="_blank" rel="noreferrer">Instagram @{LEGAL.instagram}</a>
        </p>
      </main>
    </div>
  );
}

/** How to reach us, from whatever contact details are filled in. */
export function ContactLines() {
  return (
    <ul>
      {LEGAL.supportEmail && (
        <li>Email: <a href={`mailto:${LEGAL.supportEmail}`}>{LEGAL.supportEmail}</a></li>
      )}
      <li>Instagram: <a href={`https://instagram.com/${LEGAL.instagram}`}>@{LEGAL.instagram}</a></li>
      {LEGAL.mailingAddress && <li>Mail: {LEGAL.mailingAddress}</li>}
    </ul>
  );
}
