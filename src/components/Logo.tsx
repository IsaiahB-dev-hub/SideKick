import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo" aria-label="SideKick">
      <Image src="/brand/logo.png" alt="SideKick" width={112} height={42} priority />
    </Link>
  );
}
