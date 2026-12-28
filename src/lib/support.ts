// Help & support: SideKick's own contact details, the FAQ, and the "Send us a message" form rules.
import { LEGAL } from "./legal";

/** SideKick's Instagram, where pros can DM us. */
export const SUPPORT_INSTAGRAM = LEGAL.instagram;
export const SUPPORT_INSTAGRAM_URL = `https://instagram.com/${SUPPORT_INSTAGRAM}`;

/**
 * A support email address to show pros. Empty until there's a real inbox.
 * TODO(launch): set this once SideKick has a support inbox (and LEGAL.supportEmail too).
 */
export const SUPPORT_EMAIL = LEGAL.supportEmail;

export const SUPPORT_TOPICS = [
  { id: "question", label: "A question" },
  { id: "problem", label: "Something isn't working" },
  { id: "billing", label: "My plan or billing" },
  { id: "idea", label: "An idea for SideKick" },
  { id: "privacy", label: "Privacy: see, fix or delete my data" },
  { id: "other", label: "Something else" },
] as const;

export type SupportTopic = (typeof SUPPORT_TOPICS)[number]["id"];

export const topicLabel = (id: string) => SUPPORT_TOPICS.find((t) => t.id === id)?.label ?? "Something else";

export const SUPPORT_MAX = 4000;
/** How many messages one person can send in an hour, so a stuck button can't flood the inbox. */
export const SUPPORT_PER_HOUR = 5;

/** Checks the form. Returns the cleaned topic and message, or what to fix. */
export function cleanSupportMessage(topic: unknown, message: unknown): { topic: SupportTopic; message: string } | { error: string } {
  const t = SUPPORT_TOPICS.find((x) => x.id === topic)?.id ?? "other";
  const m = String(message ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (m.length < 3) return { error: "Tell us a little about what you need." };
  if (m.length > SUPPORT_MAX) return { error: `That's a long one. Keep it under ${SUPPORT_MAX.toLocaleString("en-US")} characters, or DM us on Instagram.` };
  return { topic: t, message: m };
}

/** Short answers to what pros ask most. Keep these true to how the app works today. */
export const FAQ: { q: string; a: string; link?: { href: string; label: string } }[] = [
  {
    q: "How do clients book with me?",
    a: "Share your booking link. Put it in your Instagram bio, text it to clients, or print the QR code. Clients pick a service and an open time and they're booked.",
    link: { href: "/app/share", label: "Get my link and QR code" },
  },
  {
    q: "Why is my booking page off?",
    a: "Your booking page turns on once the shop owner picks a SideKick plan. Until then you can still set everything up.",
    link: { href: "/app/settings#plan", label: "See plans" },
  },
  {
    q: "Where does deposit money go?",
    a: "Straight to your own Stripe account, and Stripe pays it out to your bank. SideKick never holds your money and never takes a percentage.",
  },
  {
    q: "Can I bring my clients from Booksy, Square or another app?",
    a: "Yes. Download your client list from your old app as a spreadsheet, then import it. We'll match up names, phones and emails.",
    link: { href: "/app/clients/import", label: "Import clients" },
  },
  {
    q: "Do clients get appointment reminders?",
    a: "Yes, by email. SideKick emails each client about a day before their visit, with a link to change or cancel. It goes out before your free-cancel window closes, unless that window is close to 2 days or longer. Clients need an email on their profile, and you can add one from Clients.",
    link: { href: "/app/clients", label: "Open Clients" },
  },
  {
    q: "How do rebooking reminders and Fill empty spots work?",
    a: "On the Pro, Shop and Elite plans, SideKick shows who's due back and who's likely to want an open time, with a text ready to go. Tap it and it opens in your own Messages app, and you press send. Mark visits done so clients show up.",
    link: { href: "/app/grow/rebook", label: "See who's due" },
  },
  {
    q: "How do I add the people who work with me?",
    a: "On the Shop plan, open Team and send each person their join link. They get their own calendar and booking page.",
    link: { href: "/app/team", label: "Open Team" },
  },
  {
    q: "How do I change or cancel my plan?",
    a: "Go to Settings and tap your plan. You can switch plans, update your card or cancel any time.",
    link: { href: "/app/settings#plan", label: "Open my plan" },
  },
  {
    q: "How do I put SideKick on my phone's home screen?",
    a: "On iPhone, open SideKick in Safari, tap the Share button, then Add to Home Screen. On Android, open the Chrome menu and tap Add to Home screen.",
  },
];
