export const RESERVED_HANDLES = new Set([
  "app", "api", "auth", "login", "logout", "signup", "onboarding", "b", "book", "settings", "admin",
  "pricing", "about", "help", "support", "terms", "privacy", "legal", "blog", "manifest", "icons",
  "static", "public", "_next", "sidekick", "www", "mail", "dashboard", "webhooks", "manychat", "stripe", "join", "team", "demo", "credits",
  // Pages and files that already live at the top level of the site.
  "forgot", "reset-password", "welcome", "update-needed", "brand", "icon", "apple-icon", "favicon", "robots", "sitemap",
]);

export function cleanHandle(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/^-+/, "").slice(0, 30);
}

export function handleProblem(h: string): string | null {
  if (h.length < 2) return "Booking link needs at least 2 letters or numbers";
  if (!/^[a-z0-9][a-z0-9-]{1,29}$/.test(h)) return "Use letters, numbers and dashes only";
  if (RESERVED_HANDLES.has(h)) return "That booking link is reserved. Try another.";
  return null;
}

export function digitsOnly(s: string) {
  const d = s.replace(/\D/g, "");
  return d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
