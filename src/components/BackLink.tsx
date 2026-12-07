"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { pageName, previousEntry, readNav, type NavEntry } from "@/lib/nav-memory";

const noSubscribe = () => () => {};

export const Chevron = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
);

/**
 * The back button. `href`/`label` are where it goes by default (the page above this one).
 * With `smart`, it goes back to the page the person actually came from in this tab, and says its name.
 * Without JavaScript it is a plain link to `href`.
 */
export function BackLink({ href, label = "Back", smart = false, className = "back" }: { href: string; label?: string; smart?: boolean; className?: string }) {
  const path = usePathname();
  const router = useRouter();
  // Read on the client only (the server has no history): a string snapshot so it stays stable between renders.
  const snap = useSyncExternalStore(
    noSubscribe,
    () => (smart ? JSON.stringify(previousEntry(readNav(), path)) : "null"),
    () => "null",
  );
  const prev = JSON.parse(snap) as NavEntry | null;
  const to = prev?.url ?? href;
  const text = prev ? pageName(prev.path) : label;
  return (
    <Link
      className={className}
      href={to}
      onClick={(e) => {
        if (!prev) return;
        e.preventDefault();
        router.push(prev.url);
      }}
    >
      <Chevron />
      <span>{text}</span>
    </Link>
  );
}
