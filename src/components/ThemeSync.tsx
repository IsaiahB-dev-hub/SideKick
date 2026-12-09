"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { applyTheme } from "@/lib/theme";

/** Keeps the light/dark look right when moving between public pages and the app. Renders nothing. */
export function ThemeSync() {
  const path = usePathname();
  useEffect(() => {
    applyTheme(path);
  }, [path]);
  return null;
}
