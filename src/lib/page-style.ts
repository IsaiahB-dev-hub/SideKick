import { money } from "./money";
import type { Business, HoursMap, Service, Staff } from "./types";
import { DAY_SHORT, fmtShortTime } from "./time";

/** How a pro's public booking page looks. Stored on their staff row; every field has a safe default. */
export type PageLayout = "signature" | "lookbook" | "website";
export type PageTheme = "auto" | "light" | "dark";

export const LAYOUTS: { value: PageLayout; label: string; sub: string }[] = [
  { value: "signature", label: "Signature", sub: "Cover photo, profile photo and a clean service menu. Works with or without lots of photos." },
  { value: "lookbook", label: "Lookbook", sub: "Your photos take over the top of the page. Best when you have strong pictures of your work." },
  { value: "website", label: "Website", sub: "Like your own website: a full-screen photo, your name, a Book button and a menu for About, Services, Portfolio and more." },
];

/** Website layout: how the name and headings are lettered, and how the Book buttons look. */
export type SiteFont = "thin" | "serif" | "bold";
export type SiteButton = "outline" | "solid" | "pill";
export const SITE_FONTS: { value: SiteFont; label: string }[] = [
  { value: "thin", label: "Thin capitals" },
  { value: "serif", label: "Classic serif" },
  { value: "bold", label: "Bold block" },
];
export const SITE_BUTTONS: { value: SiteButton; label: string }[] = [
  { value: "outline", label: "Outline" },
  { value: "solid", label: "Solid" },
  { value: "pill", label: "Rounded" },
];
/** Website menu sections a pro can hide (Services always shows: it's how clients book). */
export const SITE_SECTIONS = [
  { key: "about", label: "About" },
  { key: "portfolio", label: "Portfolio" },
  { key: "shop", label: "Shop" },
  { key: "reviews", label: "Reviews" },
  { key: "contact", label: "Contact" },
] as const;
export type SiteSection = (typeof SITE_SECTIONS)[number]["key"];

export const THEMES: { value: PageTheme; label: string }[] = [
  { value: "auto", label: "Match the client's phone" },
  { value: "light", label: "Always light" },
  { value: "dark", label: "Always dark" },
];

/** Accent colors, each tuned for the light (Linen) and dark (After Hours) themes. */
export const ACCENTS: { key: string; label: string; light: string; dark: string; darkInk: string }[] = [
  { key: "brand", label: "Ember", light: "#b8442c", dark: "#ff5b3a", darkInk: "#1c0904" },
  { key: "rose", label: "Rose", light: "#a8446a", dark: "#f29bb0", darkInk: "#2a0a13" },
  { key: "sage", label: "Sage", light: "#4f6b52", dark: "#9fd6a8", darkInk: "#06210f" },
  { key: "plum", label: "Plum", light: "#6b3f73", dark: "#c3a3f0", darkInk: "#170a2a" },
  { key: "ocean", label: "Ocean", light: "#2f5d7c", dark: "#7db7ff", darkInk: "#04172a" },
  { key: "gold", label: "Gold", light: "#8a6a3a", dark: "#d9bf94", darkInk: "#1a1206" },
  { key: "ink", label: "Mono", light: "#1d1916", dark: "#f3ece3", darkInk: "#0d0b0a" },
];

export type PageStyle = {
  layout: PageLayout;
  theme: PageTheme;
  accent: (typeof ACCENTS)[number];
  coverPath: string | null;
  tagline: string;
  bio: string;
  locationNote: string;
  instagram: string;
  tiktok: string;
  website: string;
  goodToKnow: string[];
  facebook: string;
  /** Website layout settings. */
  site: { name: string; sub: string; font: SiteFont; button: SiteButton; hidden: SiteSection[] };
};

/** Reads a staff row (older databases may not have the columns yet). */
export function pageStyle(s: Partial<Staff>): PageStyle {
  return {
    layout: s.page_layout === "lookbook" || s.page_layout === "website" ? s.page_layout : "signature",
    theme: s.page_theme === "light" || s.page_theme === "dark" ? s.page_theme : "auto",
    accent: ACCENTS.find((a) => a.key === s.page_accent) ?? ACCENTS[0],
    coverPath: s.cover_path ?? null,
    tagline: s.tagline ?? "",
    bio: s.bio ?? "",
    locationNote: s.location_note ?? "",
    instagram: s.instagram ?? "",
    tiktok: s.tiktok ?? "",
    website: s.website ?? "",
    goodToKnow: (s.good_to_know ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 6),
    facebook: s.facebook ?? "",
    site: {
      name: s.site_name ?? "",
      sub: s.site_sub ?? "",
      font: s.site_font === "serif" || s.site_font === "bold" ? s.site_font : "thin",
      button: s.site_button === "solid" || s.site_button === "pill" ? s.site_button : "outline",
      hidden: (s.site_hidden ?? []).filter((k): k is SiteSection => SITE_SECTIONS.some((x) => x.key === k)),
    },
  };
}

/** Class and CSS variables for the page wrapper, so the pro's theme and accent carry through every booking step. */
export function pageWrap(st: Pick<PageStyle, "theme" | "accent">) {
  return {
    className: `bp pt-${st.theme}`,
    style: { "--aL": st.accent.light, "--aD": st.accent.dark, "--aDi": st.accent.darkInk } as React.CSSProperties,
  };
}

/** "@name" or a profile link → "name". Empty when it isn't a valid handle. */
export function cleanSocial(v: string) {
  const s = v
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com)\/@?/i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(s) ? s : "";
}

/** A Facebook page link or name → the page name (letters, numbers, dots, dashes). Empty when it isn't valid. */
export function cleanFacebook(v: string) {
  const s = v
    .trim()
    .replace(/^https?:\/\/(www\.|m\.)?(facebook|fb)\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9.\-]{2,60}$/.test(s) && !/^(profile\.php|pages|groups|share)$/i.test(s) ? s : "";
}

/** Only plain web links, so a booking page never links to anything odd. Adds https:// when missing. */
export function cleanWebsite(v: string) {
  let s = v.trim();
  if (!s) return "";
  if (!/^[a-z]+:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    if (!u.hostname.includes(".") || u.username || u.password) return "";
    const out = u.toString();
    return out.length <= 200 ? out : "";
  } catch {
    return "";
  }
}

export function websiteLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Website";
  }
}

/** The booking policy as separate lines. Built from the same settings the app enforces, so the page never promises something else. */
export function policyItems(b: Pick<Business, "deposit_type" | "deposit_value" | "cancel_window_hours" | "no_show_pct">) {
  const dep = b.deposit_value ? (b.deposit_type === "pct" ? `${b.deposit_value}%` : money(b.deposit_value)) : "";
  const items: { title: string; text: string }[] = [
    { title: "Deposit", text: dep ? `A ${dep} deposit holds your spot and comes off your total.` : "No deposit needed to book." },
    { title: "Cancel or move", text: `Free to cancel or reschedule up to ${b.cancel_window_hours} hours before.` },
  ];
  if (b.no_show_pct) items.push({ title: "No-shows", text: `No-shows are charged ${b.no_show_pct}% of the service${dep ? ", and the deposit counts toward it" : ""}.` });
  return items;
}

/** Services under their category headings, in the pro's order. Ones without a category come first, with no heading. */
export function groupServices(services: Service[]) {
  const groups: { name: string; items: Service[] }[] = [];
  for (const s of services) {
    const name = (s.category ?? "").trim();
    let g = groups.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!g) groups.push((g = { name, items: [] }));
    g.items.push(s);
  }
  return groups.sort((a, b) => (a.name ? 1 : 0) - (b.name ? 1 : 0));
}

/** Weekly hours as rows, Monday first. */
export function hoursRows(hours: HoursMap) {
  return [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = hours[d];
    return { weekday: d, day: DAY_SHORT[d], text: h ? `${fmtShortTime(h.open)} – ${fmtShortTime(h.close)}` : "Closed" };
  });
}

/** One-tap looks for the booking page: a layout, colors and (for Website) lettering and buttons. */
export type StylePreset = {
  key: string;
  label: string;
  sub: string;
  layout: PageLayout;
  theme: PageTheme;
  accent: string;
  font: SiteFont;
  button: SiteButton;
};
export const STYLE_PRESETS: StylePreset[] = [
  { key: "clean", label: "Clean", sub: "Menu first, follows the client's phone", layout: "signature", theme: "auto", accent: "brand", font: "thin", button: "outline" },
  { key: "gallery", label: "Gallery", sub: "Photos up top, light", layout: "lookbook", theme: "light", accent: "gold", font: "thin", button: "outline" },
  { key: "midnight", label: "Midnight", sub: "Photos up top, dark", layout: "lookbook", theme: "dark", accent: "ink", font: "thin", button: "outline" },
  { key: "studio", label: "Studio", sub: "Website, thin capitals", layout: "website", theme: "light", accent: "ink", font: "thin", button: "outline" },
  { key: "bold", label: "Bold", sub: "Website, dark and loud", layout: "website", theme: "dark", accent: "brand", font: "bold", button: "solid" },
  { key: "classic", label: "Classic", sub: "Website, serif and rounded", layout: "website", theme: "light", accent: "sage", font: "serif", button: "pill" },
];

/** The preset that matches a pro's current look, if any. */
export function currentPreset(st: Pick<PageStyle, "layout" | "theme" | "accent" | "site">): StylePreset | null {
  return STYLE_PRESETS.find((p) =>
    p.layout === st.layout && p.theme === st.theme && p.accent === st.accent.key &&
    (p.layout !== "website" || (p.font === st.site.font && p.button === st.site.button)),
  ) ?? null;
}

/** What's left to make a booking page look finished. Each item links to where it's fixed. */
export function pageChecklist(st: Pick<PageStyle, "coverPath" | "tagline" | "bio" | "instagram" | "tiktok" | "facebook" | "website">, photos: number, services: Pick<Service, "description">[]) {
  const described = services.filter((s) => (s.description ?? "").trim()).length;
  return [
    { key: "cover", label: "Cover photo", done: !!st.coverPath, href: "#cover" },
    { key: "tagline", label: "One line about what you do", done: !!st.tagline.trim(), href: "#about" },
    { key: "bio", label: "A short bio", done: !!st.bio.trim(), href: "#about" },
    { key: "photos", label: "3 or more work photos", done: photos >= 3, href: "/app/photos" },
    { key: "links", label: "Instagram or another link", done: !!(st.instagram || st.tiktok || st.facebook || st.website), href: "#links" },
    { key: "menu", label: "Descriptions on your services", done: services.length > 0 && described * 2 >= services.length, href: "#menu" },
  ];
}
