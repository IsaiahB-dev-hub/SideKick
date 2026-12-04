import Image from "next/image";
import Link from "next/link";

/** SideKick lockup: SK calendar icon plus the wordmark in the display font. */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo" aria-label="SideKick home">
      <Image src="/brand/icon-192.png" alt="" width={34} height={34} priority />
      <span className="wordmark" aria-hidden="true">Side<b>Kick</b></span>
    </Link>
  );
}
