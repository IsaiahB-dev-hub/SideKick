/** Where the person has been in this tab, so a back button can return to the page they came from. */

export const NAV_KEY = "sk-nav";
const MAX = 15;

export type NavEntry = { path: string; url: string };

export function readNav(): NavEntry[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(NAV_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((e) => e && typeof e.path === "string" && typeof e.url === "string") : [];
  } catch {
    return [];
  }
}

/** Records a visit. Same page again (new day, saved form): replace. The page before this one: the person went back, so drop the last. */
export function recordNav(stack: NavEntry[], next: NavEntry): NavEntry[] {
  const s = stack.slice();
  if (s.length && s[s.length - 1].path === next.path) s[s.length - 1] = next;
  else if (s.length > 1 && s[s.length - 2].path === next.path) { s.pop(); s[s.length - 1] = next; }
  else s.push(next);
  return s.slice(-MAX);
}

/** The page before the current one, if it is a different page. */
export function previousEntry(stack: NavEntry[], currentPath: string): NavEntry | null {
  // The current page may or may not be recorded yet (the recorder runs after the page's own effects).
  const prev = stack[stack.length - 1]?.path === currentPath ? stack[stack.length - 2] : stack[stack.length - 1];
  return prev && prev.path !== currentPath ? prev : null;
}

const NAMES: [RegExp, string][] = [
  [/^\/app$/, "Calendar"],
  [/^\/app\/clients$/, "Clients"],
  [/^\/app\/clients\/import$/, "Import"],
  [/^\/app\/clients\/[^/]+$/, "Client"],
  [/^\/app\/money$/, "Money"],
  [/^\/app\/grow$/, "Grow"],
  [/^\/app\/grow\/dm$/, "DM booking"],
  [/^\/app\/grow\/switch$/, "Switching"],
  [/^\/app\/grow\/rebook$/, "Rebooking"],
  [/^\/app\/grow\/gaps$/, "Open times"],
  [/^\/app\/setup$/, "Setup"],
  [/^\/app\/setup\/look$/, "Page look"],
  [/^\/app\/settings$/, "Settings"],
  [/^\/app\/help$/, "Help"],
  [/^\/app\/team$/, "Team"],
  [/^\/app\/photos$/, "Photos"],
  [/^\/app\/share$/, "Share"],
  [/^\/terms$/, "Terms"],
  [/^\/privacy$/, "Privacy"],
  [/^\/$/, "Home"],
];

/** A short name for a page, for the back button's label. */
export function pageName(path: string): string {
  return NAMES.find(([re]) => re.test(path))?.[1] ?? "Back";
}
