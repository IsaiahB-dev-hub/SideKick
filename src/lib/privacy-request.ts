// Privacy requests: anyone (a Pro or a Client who booked) can ask to see, fix or delete their data,
// or stop texts/emails, without needing an account. They land in the /admin support inbox as topic "privacy".

export const PRIVACY_KINDS = [
  { id: "delete", label: "Delete my information" },
  { id: "access", label: "Send me a copy of my information" },
  { id: "correct", label: "Fix something that's wrong" },
  { id: "account", label: "Close my SideKick account (Pros)" },
  { id: "optout", label: "Stop emails or texts" },
  { id: "other", label: "Another privacy question" },
] as const;

export const PRIVACY_WHO = [
  { id: "client", label: "I booked with someone on SideKick" },
  { id: "pro", label: "I have a SideKick account" },
  { id: "other", label: "Something else" },
] as const;

export type PrivacyKind = (typeof PRIVACY_KINDS)[number]["id"];

/** How many requests one email can send in an hour, and how many we take from everyone in an hour. */
export const PRIVACY_PER_EMAIL_HOUR = 3;
export const PRIVACY_PER_HOUR = 40;
export const PRIVACY_DETAILS_MAX = 2000;

const one = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export type PrivacyRequest = { kind: PrivacyKind; who: string; name: string; email: string; phone: string; pro: string; details: string };

/** Checks the form. Returns the cleaned request, or what to fix. */
export function cleanPrivacyRequest(f: Record<string, unknown>): PrivacyRequest | { error: string } {
  const kind = PRIVACY_KINDS.find((k) => k.id === f.kind)?.id;
  if (!kind) return { error: "Pick what you'd like us to do." };
  const who = PRIVACY_WHO.find((w) => w.id === f.who)?.id ?? "other";
  const name = one(f.name, 120);
  const email = one(f.email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter an email we can reply to." };
  const phone = one(f.phone, 40);
  const pro = one(f.pro, 160);
  const details = String(f.details ?? "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, PRIVACY_DETAILS_MAX);
  if (kind === "other" && details.length < 3) return { error: "Tell us a little about your question." };
  return { kind, who, name, email, phone, pro, details };
}

/** The request as plain text, for the support inbox and the owner's email. */
export function privacyRequestText(r: PrivacyRequest) {
  const k = PRIVACY_KINDS.find((x) => x.id === r.kind)!.label;
  const w = PRIVACY_WHO.find((x) => x.id === r.who)?.label ?? r.who;
  return [
    `Privacy request: ${k}`,
    `Who: ${w}`,
    `Name: ${r.name || "(not given)"}`,
    `Email: ${r.email}`,
    `Phone: ${r.phone || "(not given)"}`,
    `Business they booked with / their business: ${r.pro || "(not given)"}`,
    "",
    r.details || "(no extra details)",
    "",
    "Before acting: confirm the request by replying to this email address, and match it to records with the same email or phone.",
  ].join("\n");
}
