// The welcome moment: the email Isaiah sends a new pro, and the "first moves" list on /welcome.
// No database or network calls here, so it can be tested and used anywhere.
import { founderOfferShort } from "./founders";
import { LEGAL } from "./legal";

/** Who signs the welcome email. */
export const FOUNDER_NAME = "Isaiah";
export const BRAND_TAGLINE = "Booked & Paid";

/** How long after setup /welcome still shows. After that it sends people to their calendar. */
export const WELCOME_WINDOW_MS = 1000 * 60 * 60 * 48;

export function welcomeStillOpen(startedAt: string | null | undefined, now = Date.now()) {
  if (!startedAt) return true;
  const t = Date.parse(startedAt);
  return Number.isNaN(t) || now - t < WELCOME_WINDOW_MS;
}

export type FirstMove = { id: string; title: string; sub: string; href: string; done: boolean };

/** The checklist on the welcome screen. Done items get a check. */
export function firstMoves(o: { isOwner: boolean; photos: number; hasAvatar: boolean; clients: number; stripeReady: boolean; usesShopStripe: boolean; teamSize: number }): FirstMove[] {
  const moves: FirstMove[] = [
    { id: "bio", title: "Put your link in your Instagram bio", sub: "It’s where most clients will find you.", href: "#link", done: false },
    { id: "photos", title: "Show off your work", sub: "Add a profile photo and a few pictures. Clients book what they can see.", href: "/app/photos", done: o.hasAvatar && o.photos >= 3 },
  ];
  if (!o.usesShopStripe)
    moves.push({ id: "stripe", title: "Turn on deposits", sub: "Connect Stripe so no-shows pay you. Money goes straight to your bank.", href: "/app/setup", done: o.stripeReady });
  moves.push({ id: "clients", title: "Bring your clients with you", sub: "Import your list from Booksy, Square, Vagaro or any spreadsheet.", href: "/app/clients/import", done: o.clients > 0 });
  if (o.isOwner) moves.push({ id: "team", title: "Invite your team", sub: "Each person gets their own calendar and link.", href: "/app/team", done: o.teamSize > 1 });
  moves.push({ id: "dm", title: "Let Instagram DMs book for you", sub: "Clients text BOOK and get your openings back.", href: "/app/grow/dm", done: false });
  return moves;
}

// ---------- Email ----------

const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const RED = "#c93719";
const INK = "#1b1815";
const MUT = "#5f5850";
const CREAM = "#f5f2ec";
const NIGHT = "#0e0e10";
const DISPLAY = "'Big Shoulders Display',Impact,'Arial Narrow Bold',sans-serif";
const BODY = "Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";

/**
 * SideKick's branded email frame: night header with the logo, a cream card, a red
 * "Booked & Paid" sign-off. Built with tables and inline styles so Gmail, Outlook and
 * Apple Mail all show it the same. `inner` is trusted HTML.
 */
export function brandEmailShell(o: { siteUrl: string; preheader: string; inner: string; footnote?: string }) {
  const logo = `${o.siteUrl}/brand/icon-192.png`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>SideKick</title>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800&family=Inter:wght@400;600;700&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${CREAM};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${h(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td style="background:${NIGHT};border-radius:20px 20px 0 0;padding:22px 28px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;padding-right:10px;"><img src="${h(logo)}" width="40" height="40" alt="" style="display:block;border:0;border-radius:10px;"></td>
<td style="vertical-align:middle;font:800 30px/1 ${DISPLAY};color:#f4f1ec;letter-spacing:.01em;">Side<span style="color:#ff5b3a;">Kick</span></td>
</tr></table>
</td></tr>
<tr><td style="background:${RED};height:6px;font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td style="background:#ffffff;padding:32px 28px 28px;font:16px/1.55 ${BODY};color:${INK};border-radius:0 0 20px 20px;">
${o.inner}
</td></tr>
<tr><td align="center" style="padding:20px 12px 0;font:800 18px/1 ${DISPLAY};color:${RED};letter-spacing:.08em;text-transform:uppercase;">${h(BRAND_TAGLINE)}</td></tr>
<tr><td align="center" style="padding:8px 12px 0;font:13px/1.5 ${BODY};color:${MUT};">SideKick · Booking for appointment-based pros · <a href="https://instagram.com/sidekickbooking" style="color:${MUT};">@sidekickbooking</a></td></tr>
${o.footnote ? `<tr><td align="center" style="padding:8px 12px 0;font:12px/1.5 ${BODY};color:${MUT};">${h(o.footnote)}</td></tr>` : ""}
<tr><td align="center" style="padding:6px 12px 0;font:12px/1.5 ${BODY};color:${MUT};">${h(companyLine())}</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

/** "SideKick Booking LLC · mailing address" for email footers (the address shows once it's filled in legal.ts). */
export function companyLine() {
  return [LEGAL.legalName || LEGAL.brand, LEGAL.mailingAddress].filter(Boolean).join(" · ");
}

/** Why a pro got an account email. */
export const ACCOUNT_EMAIL_REASON = "You’re getting this one-time email because you created a SideKick account.";

export const emailHeadline = (text: string) =>
  `<h1 style="margin:0 0 14px;font:800 40px/1.02 ${DISPLAY};color:${INK};text-transform:uppercase;letter-spacing:.01em;">${text}</h1>`;
export const emailP = (html: string, extra = "") => `<p style="margin:0 0 14px;${extra}">${html}</p>`;
export const emailButton = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;"><tr><td style="background:${RED};border-radius:12px;"><a href="${h(href)}" style="display:inline-block;padding:14px 22px;font:700 16px ${BODY};color:#ffffff;text-decoration:none;">${h(label)}</a></td></tr></table>`;

export type WelcomeFacts = {
  to: string;
  proName: string;
  businessName: string;
  link: string;
  appUrl: string;
  siteUrl: string;
  /** "Dec 14" while plans aren't open yet, else null. */
  plansOpenOn: string | null;
  /** Founding spots left, or null to leave the founder line out. */
  founderSpotsLeft: number | null;
};

/** The founder's welcome note: short, personal, three tips. */
export function welcomeEmail(f: WelcomeFacts) {
  const first = f.proName.trim().split(/\s+/)[0] || "there";
  const pretty = f.link.replace(/^https?:\/\//, "");
  const tips = [
    ["Put your link in your Instagram bio.", "That’s where most clients will find you. Copy it from the Share page in the app."],
    ["Show off your work.", "Add a profile photo and a few pictures. Clients book what they can see."],
    ["Turn on deposits.", "Connect Stripe in Setup so no-shows pay you, not cost you. Money goes straight to your bank."],
  ];
  const extras: string[] = [];
  if (f.plansOpenOn) extras.push(`Plans open ${f.plansOpenOn}. Set everything up for free until then.`);
  if (f.founderSpotsLeft && f.founderSpotsLeft > 0)
    extras.push(`Only ${f.founderSpotsLeft} founding ${f.founderSpotsLeft === 1 ? "spot is" : "spots are"} left: ${founderOfferShort()} for as long as you stay subscribed. Claim yours in the app.`);

  const tipRows = tips
    .map(
      ([t, s], i) =>
        `<tr><td style="vertical-align:top;padding:0 12px 14px 0;width:34px;"><div style="width:30px;height:30px;border-radius:15px;background:${RED};color:#fff;font:800 18px/30px ${DISPLAY};text-align:center;">${i + 1}</div></td><td style="vertical-align:top;padding:0 0 14px;font:15px/1.5 ${BODY};color:${INK};"><b>${h(t)}</b><br><span style="color:${MUT};">${h(s)}</span></td></tr>`,
    )
    .join("");

  const inner = [
    emailHeadline(`You&rsquo;re in, ${h(first)}! 🎉`),
    emailP(`It&rsquo;s ${FOUNDER_NAME}, founder of SideKick. You just set up <b>${h(f.businessName)}</b>, and I&rsquo;m genuinely pumped you&rsquo;re here.`),
    emailP(`SideKick is built for appointment-based pros who&rsquo;d rather be working than chasing DMs and no-shows. Here&rsquo;s your booking link:`),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 6px;"><tr><td style="background:${CREAM};border:2px dashed ${RED};border-radius:14px;padding:16px;text-align:center;font:700 17px ${BODY};"><a href="${h(f.link)}" style="color:${RED};text-decoration:none;">${h(pretty)}</a></td></tr></table>`,
    emailButton(f.link, "See my booking page"),
    `<h2 style="margin:8px 0 14px;font:800 24px/1.1 ${DISPLAY};text-transform:uppercase;color:${INK};">3 quick tips to get booked</h2>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" width="100%">${tipRows}</table>`,
    ...extras.map((x) => emailP(h(x), `background:#fbe1d6;border-radius:10px;padding:12px 14px;font-size:15px;`)),
    emailP(`Questions, ideas, anything at all? DM us <a href="https://instagram.com/sidekickbooking" style="color:${RED};font-weight:700;">@sidekickbooking</a> or send a message from Help in the app. I read every one.`),
    emailP(`Let&rsquo;s get you booked,<br><b>${FOUNDER_NAME}</b><br><span style="color:${MUT};font-size:14px;">Founder, SideKick</span>`, "margin-top:20px;"),
    emailButton(f.appUrl, "Open SideKick"),
  ].join("\n");

  const text = [
    `You're in, ${first}!`,
    "",
    `It's ${FOUNDER_NAME}, founder of SideKick. You just set up ${f.businessName}, and I'm genuinely pumped you're here.`,
    "",
    `Your booking link: ${f.link}`,
    "",
    "3 quick tips to get booked:",
    ...tips.map(([t, s], i) => `${i + 1}. ${t} ${s}`),
    ...(extras.length ? ["", ...extras] : []),
    "",
    "Questions? DM us @sidekickbooking (instagram.com/sidekickbooking) or send a message from Help in the app. I read every one.",
    "",
    `Let's get you booked,`,
    `${FOUNDER_NAME}, Founder, SideKick`,
    "",
    `Open SideKick: ${f.appUrl}`,
    "",
    "--",
    ACCOUNT_EMAIL_REASON,
    companyLine(),
  ].join("\n");

  return {
    to: f.to,
    subject: `Welcome to SideKick, ${first} 🎉`,
    text,
    html: brandEmailShell({ siteUrl: f.siteUrl, preheader: `Here’s your booking link, plus 3 quick tips to get booked.`, inner, footnote: ACCOUNT_EMAIL_REASON }),
  };
}
