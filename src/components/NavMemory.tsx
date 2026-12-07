"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { NAV_KEY, readNav, recordNav } from "@/lib/nav-memory";

/** Remembers the pages visited in this tab (sessionStorage only) for the back buttons. Renders nothing. */
export function NavMemory() {
  const path = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    try {
      const url = search ? `${path}?${search}` : path;
      sessionStorage.setItem(NAV_KEY, JSON.stringify(recordNav(readNav(), { path, url })));
    } catch {
      /* private mode or storage off: back buttons use their default page */
    }
  }, [path, search]);
  return null;
}
