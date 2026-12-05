import Link from "next/link";

/** Small footer links to the Terms and Privacy pages. */
export function LegalLinks({ className = "foot mut" }: { className?: string }) {
  return (
    <p className={`${className} legal-links`}>
      <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link>
    </p>
  );
}
