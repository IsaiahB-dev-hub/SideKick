// ManyChat replies, built from a pro's SideKick data. Pure functions, so they're easy to test.
//
// How it fits together: the pro's own ManyChat account (Pro plan, for External Request)
// sends the DM to /api/manychat?key=... When someone types BOOK, PRICE, HOURS or TODAY,
// we answer with a ManyChat "Dynamic Block" (v2) that ManyChat sends straight back in the DM.
// Reference: https://help.manychat.com/hc/en-us/articles/26673580447900

import { money } from "./money";
import { DAY_SHORT, addDays, fmtDay, fmtDuration, fmtShortTime } from "./time";

export type Ask = "book" | "price" | "hours" | "today";
export type Channel = "ig" | "fb";

/** Plans that include DM booking. */
export const DM_PLANS = ["pro", "shop", "elite"] as const;
export function planHasDms(plan: string) {
  return (DM_PLANS as readonly string[]).includes(plan);
}

/** The tag we add in the pro's ManyChat when a DM turns into a booking. */
export const DEFAULT_BOOKED_TAG = "SideKick booked";

/** A new connection key. 40 hex characters after the prefix. */
export function newApiKey(random: (n: number) => Buffer) {
  return `skmc_${random(20).toString("hex")}`;
}
export function looksLikeKey(s: string | null | undefined): s is string {
  return !!s && /^skmc_[a-f0-9]{40}$/.test(s);
}

/** Works out what the client wants from their message. Anything unclear means "book". */
export function detectAsk(text: string | null | undefined, explicit?: string | null): Ask {
  const e = (explicit ?? "").toLowerCase().trim();
  if (e === "book" || e === "price" || e === "hours" || e === "today") return e;
  const t = ` ${(text ?? "").toLowerCase()} `;
  if (/\b(today|tonight|right now|same day|asap|available now|any openings?|walk ?ins?)\b/.test(t)) return "today";
  if (/\b(price|prices|pricing|cost|costs|how much|rate|rates|menu|\$)/.test(t)) return "price";
  if (/\b(hours?|open|close|closing|schedule|days)\b/.test(t)) return "hours";
  return "book";
}

/** Which ManyChat channel the request came from. */
export function detectChannel(explicit: string | null | undefined, contact: Record<string, unknown> | null): Channel {
  const e = (explicit ?? "").toLowerCase();
  if (e === "fb" || e === "facebook" || e === "messenger") return "fb";
  if (e === "ig" || e === "instagram") return "ig";
  if (contact && (contact.ig_id || contact.ig_username)) return "ig";
  // Full Contact Data always has the Instagram fields; they're empty for a Messenger contact.
  if (contact && ("ig_id" in contact || "ig_username" in contact)) return "fb";
  return "ig";
}

/** The ManyChat contact id, if the request carried one. Only digits are accepted. */
export function contactId(contact: Record<string, unknown> | null, fromQuery?: string | null): string | null {
  const raw = String(fromQuery ?? contact?.id ?? contact?.user_id ?? contact?.subscriber_id ?? "").trim();
  return /^\d{1,30}$/.test(raw) ? raw : null;
}

/** Adds tracking to a booking link so the booking is marked as coming from a DM. */
export function trackedUrl(url: string, t: { channel: Channel; mc?: string | null; name?: string | null }) {
  const u = new URL(url);
  u.searchParams.set("src", t.channel);
  if (t.mc) u.searchParams.set("mc", t.mc);
  const name = (t.name ?? "").trim().slice(0, 80);
  if (name && name.length >= 2) u.searchParams.set("name", name);
  return u.toString();
}

// ---- What we know about the pro (or the shop's team) ----

export type ServiceInfo = { id: string; name: string; priceCents: number; durationMin: number; next: { day: string; minutes: number } | null };
export type ChairInfo = {
  name: string; // the barber or stylist
  url: string; // their booking page
  imageUrl?: string | null;
  services: ServiceInfo[];
  hours: Record<number, { open: number; close: number } | null>;
  /** Open times for their first service: today (or the next day with openings). */
  soon: { day: string; times: number[] } | null;
};
export type ReplyData = { businessName: string; today: string; chairs: ChairInfo[]; shopUrl: string };

// ---- Dynamic Block building ----

type Button = { type: "url"; caption: string; url: string };
type Message =
  | { type: "text"; text: string; buttons?: Button[] }
  | { type: "cards"; elements: { title: string; subtitle?: string; image_url?: string; action_url?: string; buttons?: Button[] }[]; image_aspect_ratio: "horizontal" | "square" };

const MAX_BUTTONS = 3;
const MAX_CARDS = 10;
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const btn = (caption: string, url: string): Button => ({ type: "url", caption: cut(caption, 20), url });

export function block(channel: Channel, messages: Message[]) {
  const content: Record<string, unknown> = { messages: messages.slice(0, 10), actions: [], quick_replies: [] };
  if (channel === "ig") content.type = "instagram";
  return { version: "v2", content };
}

/** "Today 2:15 PM", "Tomorrow 10 AM" or "Tue Dec 9, 10 AM". */
export function whenText(day: string, minutes: number, today: string) {
  const t = fmtShortTime(minutes);
  if (day === today) return `Today ${t}`;
  if (day === addDays(today, 1)) return `Tomorrow ${t}`;
  return `${fmtDay(day)}, ${t}`;
}

/** "Mon–Fri 9 AM–6 PM", one line per run of days with the same hours, starting Monday. */
export function hoursLines(hours: ChairInfo["hours"]) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const key = (d: number) => (hours[d] ? `${hours[d]!.open}-${hours[d]!.close}` : "closed");
  const lines: string[] = [];
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j + 1 < order.length && key(order[j + 1]) === key(order[i])) j++;
    const days = i === j ? DAY_SHORT[order[i]] : `${DAY_SHORT[order[i]]}–${DAY_SHORT[order[j]]}`;
    const h = hours[order[i]];
    lines.push(`${days}: ${h ? `${fmtShortTime(h.open)}–${fmtShortTime(h.close)}` : "closed"}`);
    i = j + 1;
  }
  return lines;
}

/** A few times to offer, spread out (at least 45 minutes apart) so the choice is real. */
export function spread(times: number[], n: number, gap = 45) {
  const out: number[] = [];
  for (const t of times) if (!out.length || t - out[out.length - 1] >= gap) { out.push(t); if (out.length === n) break; }
  return out;
}

function lowest(c: ChairInfo) {
  const p = c.services.map((s) => s.priceCents);
  return p.length ? Math.min(...p) : null;
}

function soonest(c: ChairInfo) {
  const xs = c.services.map((s) => s.next).filter(Boolean) as { day: string; minutes: number }[];
  xs.sort((a, b) => (a.day === b.day ? a.minutes - b.minutes : a.day < b.day ? -1 : 1));
  return xs[0] ?? null;
}

const slotUrl = (c: ChairInfo, s: ServiceInfo, day: string, minutes?: number) => {
  const u = new URL(c.url);
  u.searchParams.set("service", s.id);
  u.searchParams.set("day", day);
  if (minutes !== undefined) u.searchParams.set("time", String(minutes));
  return u.toString();
};
const serviceUrl = (c: ChairInfo, s: ServiceInfo) => {
  const u = new URL(c.url);
  u.searchParams.set("service", s.id);
  return u.toString();
};

/** Builds the reply. Links come back without tracking; the caller adds it with trackedUrl. */
export function buildReply(ask: Ask, d: ReplyData): Message[] {
  const team = d.chairs;
  const shop = team.length > 1;
  if (!team.length || team.every((c) => !c.services.length)) {
    return [{ type: "text", text: `Thanks for reaching out to ${d.businessName}! Online booking isn't open yet. We'll reply here soon.` }];
  }

  if (ask === "price") {
    if (shop) {
      const lines = team.map((c) => `${c.name}: ${lowest(c) !== null ? `from ${money(lowest(c)!)}` : "see services"}`);
      return [
        { type: "text", text: cut(`${d.businessName} prices 💈\n\n${lines.join("\n")}\n\nTap below to see every service and book.`, 900), buttons: [btn("See prices & book", d.shopUrl)] },
      ];
    }
    const c = team[0];
    const lines = c.services.map((s) => `${s.name} · ${money(s.priceCents)} · ${fmtDuration(s.durationMin)}`);
    return [{ type: "text", text: cut(`${c.name}'s prices 💈\n\n${lines.join("\n")}\n\nNo booking fee. Tap to pick a time.`, 900), buttons: [btn("Book now", c.url)] }];
  }

  if (ask === "hours") {
    if (shop) {
      const blocks = team.map((c) => `${c.name}\n${hoursLines(c.hours).join("\n")}`);
      return [{ type: "text", text: cut(`${d.businessName} hours\n\n${blocks.join("\n\n")}`, 900), buttons: [btn("Book now", d.shopUrl)] }];
    }
    const c = team[0];
    const next = soonest(c);
    const tail = next ? `\n\nNext opening: ${whenText(next.day, next.minutes, d.today)}` : "";
    return [{ type: "text", text: cut(`${c.name}'s hours\n\n${hoursLines(c.hours).join("\n")}${tail}`, 900), buttons: [btn("Book now", c.url)] }];
  }

  if (ask === "today") {
    if (shop) {
      // Who can take you soonest, one button per person (up to 3).
      const ranked = team
        .map((c) => ({ c, s: c.soon }))
        .filter((x) => x.s && x.s.times.length && x.c.services.length)
        .sort((a, b) => (a.s!.day === b.s!.day ? a.s!.times[0] - b.s!.times[0] : a.s!.day < b.s!.day ? -1 : 1));
      if (!ranked.length) return [{ type: "text", text: "We're booked up for the next few weeks. Tap below to check again later.", buttons: [btn("See times", d.shopUrl)] }];
      const anyToday = ranked.some((x) => x.s!.day === d.today);
      const lines = ranked.map((x) => `${x.c.name}: ${whenText(x.s!.day, x.s!.times[0], d.today)}`);
      return [
        {
          type: "text",
          text: cut(`${anyToday ? "Open today 👇" : "Nothing left today. Soonest openings 👇"}\n\n${lines.join("\n")}`, 900),
          buttons: ranked.slice(0, MAX_BUTTONS).map((x) => btn(`${x.c.name.split(" ")[0]} ${fmtShortTime(x.s!.times[0])}`, slotUrl(x.c, x.c.services[0], x.s!.day, x.s!.times[0]))),
        },
      ];
    }
    const c = team[0];
    const s = c.services[0];
    if (!c.soon || !c.soon.times.length) return [{ type: "text", text: `${c.name} is booked up for the next few weeks. Tap to check for openings.`, buttons: [btn("See times", c.url)] }];
    const isToday = c.soon.day === d.today;
    const label = isToday ? "today" : whenText(c.soon.day, c.soon.times[0], d.today).replace(/,? \d.*$/, "");
    const times = spread(c.soon.times, MAX_BUTTONS);
    return [
      {
        type: "text",
        text: `${isToday ? "Open today" : `Nothing left today. Next openings ${label}`} for ${s.name} (${money(s.priceCents)}). Tap a time to grab it 👇`,
        buttons: [
          ...times.slice(0, c.services.length > 1 ? 2 : 3).map((t) => btn(fmtShortTime(t), slotUrl(c, s, c.soon!.day, t))),
          ...(c.services.length > 1 ? [btn("Other services", c.url)] : []),
        ],
      },
    ];
  }

  // "book": a card for each service (or each person in a shop), with the next opening.
  if (shop) {
    const elements = team.filter((c) => c.services.length).slice(0, MAX_CARDS).map((c) => {
      const next = soonest(c);
      const low = lowest(c);
      return {
        title: cut(c.name, 80),
        subtitle: cut([low !== null ? `From ${money(low)}` : "", next ? `Next: ${whenText(next.day, next.minutes, d.today)}` : "Booked up"].filter(Boolean).join(" · "), 80),
        ...(c.imageUrl ? { image_url: c.imageUrl } : {}),
        action_url: c.url,
        buttons: [btn(`Book ${c.name.split(" ")[0]}`, c.url)],
      };
    });
    const first = team
      .map((c) => ({ c, n: soonest(c) }))
      .filter((x) => x.n)
      .sort((a, b) => (a.n!.day === b.n!.day ? a.n!.minutes - b.n!.minutes : a.n!.day < b.n!.day ? -1 : 1))[0];
    const tail = first ? `\n\n⚡ Next opening: ${whenText(first.n!.day, first.n!.minutes, d.today)} with ${first.c.name.split(" ")[0]}` : "";
    return [
      { type: "text", text: cut(`Book with ${d.businessName} 👇 Pick who you want. No booking fee.${tail}`, 900) },
      { type: "cards", elements, image_aspect_ratio: "square" },
    ];
  }
  const c = team[0];
  const elements = c.services.slice(0, MAX_CARDS).map((s) => ({
    title: cut(`${s.name} · ${money(s.priceCents)}`, 80),
    subtitle: cut(`${fmtDuration(s.durationMin)} · ${s.next ? `Next: ${whenText(s.next.day, s.next.minutes, d.today)}` : "Booked up for now"}`, 80),
    ...(c.imageUrl ? { image_url: c.imageUrl } : {}),
    action_url: serviceUrl(c, s),
    buttons: [btn("Book this", serviceUrl(c, s))],
  }));
  // One reply with everything: hours and the next opening up top, then a card per service
  // (photo, price, length, next time).
  const next = soonest(c);
  const info = [next ? `⚡ Next opening: ${whenText(next.day, next.minutes, d.today)}` : "", `🕒 Hours\n${hoursLines(c.hours).join("\n")}`].filter(Boolean).join("\n\n");
  return [
    { type: "text", text: cut(`Book with ${c.name} 👇 Tap a service to see open times. No booking fee.\n\n${info}`, 900) },
    { type: "cards", elements, image_aspect_ratio: "square" },
  ];
}

/** Adds DM tracking to every link in a reply. */
export function trackReply(messages: Message[], t: { channel: Channel; mc?: string | null; name?: string | null }): Message[] {
  const tr = (u: string) => trackedUrl(u, t);
  return messages.map((m) => {
    if (m.type === "text") return { ...m, ...(m.buttons ? { buttons: m.buttons.map((b) => ({ ...b, url: tr(b.url) })) } : {}) };
    return {
      ...m,
      elements: m.elements.map((e) => ({ ...e, ...(e.action_url ? { action_url: tr(e.action_url) } : {}), ...(e.buttons ? { buttons: e.buttons.map((b) => ({ ...b, url: tr(b.url) })) } : {}) })),
    };
  });
}

/**
 * The same reply as plain fields, for a ManyChat flow that maps the response into custom
 * fields instead of using the Dynamic Block: reply (text), link and link_caption.
 */
export function flatReply(messages: Message[]) {
  const texts: string[] = [];
  let link = "";
  let caption = "";
  for (const m of messages) {
    if (m.type === "text") {
      texts.push(m.text);
      if (!link && m.buttons?.[0]) [link, caption] = [m.buttons[0].url, m.buttons[0].caption];
    } else {
      for (const e of m.elements) texts.push(`• ${e.title}${e.subtitle ? ` (${e.subtitle})` : ""}`);
      if (!link && m.elements[0]?.buttons?.[0]) {
        // The first card links to one service: point at the whole page instead.
        const u = new URL(m.elements[0].buttons[0].url);
        u.searchParams.delete("service");
        [link, caption] = [u.toString(), "Book now"];
      }
    }
  }
  return { reply: cut(texts.join("\n"), 1000), link, link_caption: caption || "Book now" };
}
