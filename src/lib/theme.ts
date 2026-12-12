import type { Viewport } from "next";

export const THEME_KEY = "sk-theme";
export type ThemeChoice = "system" | "light" | "dark";

/**
 * Public pages (homepage, legal pages, sign in / sign up) always open in the light "Daylight" look.
 * Inside the app, a pro's choice in Setup > Appearance (or their phone setting) still applies.
 */
export const LIGHT_PATHS = ["/", "/terms", "/privacy", "/privacy/request", "/login", "/signup", "/forgot", "/reset-password"];

export function isLightPath(path: string): boolean {
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return LIGHT_PATHS.includes(p) || p.startsWith("/demo/");
}

/** Browser bar color for the always-light public pages. */
export const LIGHT_VIEWPORT: Viewport = { themeColor: "#f7f3ee" };

// Runs before first paint so the page never flashes the wrong colors.
export const THEME_SCRIPT = `try{var p=location.pathname.replace(/\\/+$/,"")||"/";if(${JSON.stringify(LIGHT_PATHS)}.indexOf(p)>-1||p.indexOf("/demo/")===0)document.documentElement.dataset.theme="light";else{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}}catch(e){}`;

/** Applies the right theme for a page after moving between pages without a full reload. */
export function applyTheme(path: string) {
  const root = document.documentElement;
  if (isLightPath(path)) {
    root.dataset.theme = "light";
    return;
  }
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {}
  if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  else root.removeAttribute("data-theme");
}
