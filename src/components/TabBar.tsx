"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = {
  cal: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  cli: <><circle cx="9" cy="8" r="4" /><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5" /></>,
  mon: <><rect x="2" y="6" width="20" height="13" rx="3" /><circle cx="12" cy="12.5" r="2.8" /><path d="M6 9.5v.01M18 15.5v.01" /></>,
  grow: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  set: <><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></>,
};

const TABS = [
  { href: "/app", label: "Calendar", icon: ICONS.cal, match: (p: string) => p === "/app" },
  { href: "/app/clients", label: "Clients", icon: ICONS.cli, match: (p: string) => p.startsWith("/app/clients") },
  { href: "/app/money", label: "Money", icon: ICONS.mon, match: (p: string) => p.startsWith("/app/money") },
  { href: "/app/grow", label: "Grow", icon: ICONS.grow, match: (p: string) => p.startsWith("/app/grow") || p.startsWith("/app/share") || p.startsWith("/app/photos") },
  { href: "/app/setup", label: "Setup", icon: ICONS.set, match: (p: string) => p.startsWith("/app/setup") || p.startsWith("/app/settings") || p.startsWith("/app/help") || p.startsWith("/app/team") },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabs" style={{ ["--tabs" as string]: TABS.length }} aria-label="Main">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={t.match(path) ? "on" : ""} aria-current={t.match(path) ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{t.icon}</svg>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
