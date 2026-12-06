import Link from "next/link";
import { SUPPORT_INSTAGRAM, SUPPORT_INSTAGRAM_URL } from "@/lib/support";

/** Small footer links: Terms, Privacy and SideKick's Instagram. */
export function LegalLinks({ className = "foot mut" }: { className?: string }) {
  return (
    <p className={`${className} legal-links`}>
      <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> ·{" "}
      <a href={SUPPORT_INSTAGRAM_URL} target="_blank" rel="noreferrer">Instagram @{SUPPORT_INSTAGRAM}</a>
    </p>
  );
}
