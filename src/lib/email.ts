// Booking emails: the words in each one, and sending them through Resend.
// Needs RESEND_API_KEY and EMAIL_FROM in Vercel. Without them, nothing is sent and nothing breaks.

export type EmailKind = "booked" | "cancelled" | "moved";

export type BookingFacts = {
  shop: string;
  pro: string;
  client: string;
  clientPhone: string;
  service: string;
  when: string; // e.g. "Fri, Dec 12 at 2:30 PM"
  price: string;
  deposit?: string;
  /** Nothing was paid or saved online: the client pays in person. */
  payAtShop?: boolean;
  shopPhone?: string;
  city?: string;
  manageUrl: string;
  calendarUrl: string;
  appUrl: string;
  /** Cancelled, and the time is still ahead: where the pro can offer it to other clients. */
  fillUrl?: string;
  note?: string;
  /** Products to have ready at the visit, e.g. "Pomade ($22), Comb ($8)". Paid in person. */
  products?: string;
};

export type Email = { to: string; subject: string; text: string; html: string };

const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function wrap(lines: string[], button?: { href: string; label: string }, extra?: { href: string; label: string }) {
  const body = lines.map((l) => `<p style="margin:0 0 12px">${h(l)}</p>`).join("");
  const btn = (b: { href: string; label: string }, primary: boolean) =>
    `<a href="${h(b.href)}" style="display:inline-block;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:600;margin:4px 8px 4px 0;${primary ? "background:#c93719;color:#fff" : "border:1px solid #d8d0c4;color:#1b1815"}">${h(b.label)}</a>`;
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b1815;max-width:520px">${body}${button ? `<p style="margin:16px 0">${btn(button, true)}${extra ? btn(extra, false) : ""}</p>` : ""}<p style="margin:24px 0 0;color:#5f5850;font-size:13px">Booked with SideKick. No booking fees, ever.</p></div>`;
}

const text = (lines: string[], links: string[]) => [...lines, "", ...links, "", "Booked with SideKick."].join("\n");

/** The client's email. */
export function clientEmail(kind: EmailKind, to: string, f: BookingFacts): Email {
  const first = f.client.split(" ")[0];
  const head =
    kind === "booked" ? `You're booked, ${first}!` : kind === "moved" ? `Your appointment moved, ${first}.` : `Your appointment is cancelled, ${first}.`;
  const lines =
    kind === "cancelled"
      ? [head, `${f.service} with ${f.pro} at ${f.shop}, ${f.when}, is cancelled.`]
      : [
          head,
          `${f.service} with ${f.pro} at ${f.shop}`,
          `${f.when}${f.city ? ` · ${f.city}` : ""}`,
          `${f.price}${f.deposit ? ` · ${f.deposit} deposit paid` : f.payAtShop ? " · pay at the shop" : ""}`,
          ...(f.products ? [`Picking up at your visit: ${f.products} (pay in person)`] : []),
          "Need to change it? Use the link below to reschedule or cancel.",
        ];
  if (f.shopPhone) lines.push(`Questions? Call or text ${f.shopPhone}.`);
  const subject = kind === "booked" ? `Booked: ${f.service} with ${f.pro}, ${f.when}` : kind === "moved" ? `Moved: ${f.service} is now ${f.when}` : `Cancelled: ${f.service}, ${f.when}`;
  const manage = { href: f.manageUrl, label: kind === "cancelled" ? "View booking" : "Change or cancel" };
  const cal = kind === "cancelled" ? undefined : { href: f.calendarUrl, label: "Add to calendar" };
  return { to, subject, text: text(lines, [`Change or cancel: ${f.manageUrl}`, ...(cal ? [`Add to calendar: ${f.calendarUrl}`] : [])]), html: wrap(lines, manage, cal) };
}

/**
 * The client's reminder before their visit. Only about this appointment, with nothing promotional
 * in it, so it stays an appointment email and not marketing.
 */
export function reminderEmail(to: string, f: BookingFacts & { freeUntil?: string }): Email {
  const lines = [
    `See you soon, ${f.client.split(" ")[0]}.`,
    `${f.service} with ${f.pro} at ${f.shop}`,
    `${f.when}${f.city ? ` · ${f.city}` : ""}`,
    `${f.price}${f.deposit ? ` · ${f.deposit} deposit paid` : f.payAtShop ? " · pay at the shop" : ""}`,
    ...(f.products ? [`Picking up at your visit: ${f.products} (pay in person)`] : []),
    f.freeUntil ? `Can't make it? You can change or cancel for free until ${f.freeUntil}.` : `Can't make it? Use the link below to let ${f.pro} know.`,
  ];
  if (f.shopPhone) lines.push(`Questions? Call or text ${f.shopPhone}.`);
  return {
    to,
    subject: `Reminder: ${f.service} with ${f.pro}, ${f.when}`,
    text: text(lines, [`Change or cancel: ${f.manageUrl}`, `Add to calendar: ${f.calendarUrl}`]),
    html: wrap(lines, { href: f.manageUrl, label: "Change or cancel" }, { href: f.calendarUrl, label: "Add to calendar" }),
  };
}

/** The pro's heads-up. */
export function proEmail(kind: EmailKind, to: string, f: BookingFacts): Email {
  const verb = kind === "booked" ? "New booking" : kind === "moved" ? "Booking moved" : "Booking cancelled";
  const lines = [
    `${verb}: ${f.client} · ${f.service}`,
    `${f.when}`,
    `${f.price}${f.deposit ? ` · ${f.deposit} deposit paid` : f.payAtShop ? " · client pays at the shop" : ""}`,
    `Client phone: ${f.clientPhone}`,
  ];
  if (f.products) lines.push(`Have ready: ${f.products} (client pays at the visit)`);
  if (f.note) lines.push(`Note: ${f.note}`);
  const cal = { href: f.appUrl, label: "Open calendar" };
  const fill = kind === "cancelled" && f.fillUrl ? { href: f.fillUrl, label: "Fill this spot" } : undefined;
  return { to, subject: `${verb}: ${f.client}, ${f.when}`, text: text(lines, [...(fill ? [`Fill this spot: ${fill.href}`] : []), `Open your calendar: ${f.appUrl}`]), html: fill ? wrap(lines, fill, cal) : wrap(lines, cal) };
}

/**
 * After a visit is marked done: asks the client how it went. Sent for every finished visit, good
 * or bad, with no reward offered, so reviews stay honest (FTC rules on consumer reviews).
 */
export function reviewRequestEmail(to: string, f: { client: string; pro: string; shop: string; service: string; reviewUrl: string }): Email {
  const first = f.client.split(" ")[0];
  const lines = [
    `Thanks for coming in, ${first}.`,
    `How was your ${f.service} with ${f.pro}? Your honest review helps other clients find ${f.shop}, and it only takes a minute.`,
    "Your first name and last initial show with your review.",
  ];
  return {
    to,
    subject: `How was your visit with ${f.pro}?`,
    text: text(lines, [`Leave a review: ${f.reviewUrl}`]),
    html: wrap(lines, { href: f.reviewUrl, label: "Leave a review" }),
  };
}

export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/**
 * What happened to an email. "retry": a hiccup, worth trying again. "limited": over Resend's
 * sending limit. "rejected": it will never go out as is (e.g. a bad address).
 */
export type SendResult = "sent" | "retry" | "limited" | "rejected";
type SendOpts = { replyTo?: string; from?: string; idempotencyKey?: string };

/** Sends one email and says how it went. Never throws. With an idempotencyKey, Resend sends it only once a day. */
export async function deliverEmail(e: Email, opts: SendOpts = {}): Promise<SendResult> {
  if (!isEmailConfigured()) return "retry";
  if (!/^\S+@\S+\.\S+$/.test(e.to)) return "rejected";
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        ...(opts.idempotencyKey ? { "Idempotency-Key": opts.idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: opts.from || process.env.EMAIL_FROM, to: [e.to], subject: e.subject, text: e.text, html: e.html, ...(opts.replyTo ? { reply_to: opts.replyTo } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) return "sent";
    const why = await r.text().catch(() => "");
    console.error("email failed", r.status, why);
    if (r.status === 429) return "limited";
    // This key was already used, so an earlier try did go out (we just never heard back).
    if (r.status === 409 && why.includes("invalid_idempotent_request")) return "sent";
    return r.status === 400 || r.status === 422 ? "rejected" : "retry";
  } catch (err) {
    console.error("email failed", err);
    return "retry";
  }
}

/** Sends one email. Never throws: a failed email must not break a booking. */
export async function sendEmail(e: Email, opts: SendOpts = {}) {
  return (await deliverEmail(e, opts)) === "sent";
}
