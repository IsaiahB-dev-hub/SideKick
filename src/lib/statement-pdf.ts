// Draws earnings statements and chair payout reports as PDFs (pdf-lib, standard fonts, no network).
// Look: "Linen" (the light theme) so it prints cleanly: cream band, terracotta accent, serif headings.
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { money } from "./money";
import {
  PAYOUT_DISCLAIMER,
  STATEMENT_DISCLAIMER,
  throughStripe,
  type ChairLine,
  type Period,
  type Totals,
} from "./statement";

const W = 612; // US Letter
const H = 792;
const M = 48; // side margin

const C = {
  ink: rgb(0.11, 0.09, 0.08),
  mut: rgb(0.43, 0.39, 0.36),
  line: rgb(0.87, 0.83, 0.78),
  cream: rgb(0.969, 0.953, 0.933), // #f7f3ee
  sand: rgb(0.937, 0.913, 0.882),
  accent: rgb(0.722, 0.267, 0.173), // #b8442c
};

type Fonts = { serif: PDFFont; sans: PDFFont; bold: PDFFont };

export type StatementInput = {
  businessName: string;
  proName: string;
  /** Whose numbers these are when an owner picks one person, e.g. "Dre Mitchell". Empty = the whole business. */
  scope: string;
  city: string;
  link: string;
  period: Period;
  preparedOn: string;
  totals: Totals;
  months: { label: string; t: Totals }[];
};

export type PayoutInput = {
  businessName: string;
  proName: string;
  city: string;
  link: string;
  period: Period;
  preparedOn: string;
  lines: ChairLine[];
  sum: { gross: number; cut: number; payout: number };
};

/** Standard PDF fonts only cover Windows-1252; swap or drop anything else (emoji, other scripts). */
function safe(font: PDFFont, s: string) {
  const set = new Set(font.getCharacterSet());
  return [...s.normalize("NFC")]
    .map((ch) => {
      if (set.has(ch.codePointAt(0)!)) return ch;
      const plain = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return plain && [...plain].every((c) => set.has(c.codePointAt(0)!)) ? plain : "";
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function fit(font: PDFFont, s: string, size: number, max: number) {
  let t = safe(font, s);
  if (font.widthOfTextAtSize(t, size) <= max) return t;
  while (t.length > 1 && font.widthOfTextAtSize(`${t}…`, size) > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function wrap(font: PDFFont, s: string, size: number, max: number) {
  const words = safe(font, s).split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

type Align = "left" | "right";
function text(page: PDFPage, font: PDFFont, s: string, x: number, y: number, size: number, color = C.ink, opts: { align?: Align; max?: number } = {}) {
  const t = opts.max ? fit(font, s, size, opts.max) : safe(font, s);
  const w = font.widthOfTextAtSize(t, size);
  page.drawText(t, { x: opts.align === "right" ? x - w : x, y, size, font, color });
}

function rule(page: PDFPage, y: number, x1 = M, x2 = W - M, color = C.line, thickness = 0.75) {
  page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness, color });
}

const usd = (c: number) => money(c).replace(/^(\$[\d,]+)$/, "$1.00");

async function fonts(doc: PDFDocument): Promise<Fonts> {
  return {
    serif: await doc.embedFont(StandardFonts.TimesRoman),
    sans: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
}

/** Cream header band with the brand mark, title and who/when. Returns the y below it. */
function header(page: PDFPage, f: Fonts, o: { kicker: string; title: string; sub: string[]; right: string[] }) {
  const top = 176;
  page.drawRectangle({ x: 0, y: H - top, width: W, height: top, color: C.cream });
  page.drawRectangle({ x: 0, y: H - top, width: W, height: 3, color: C.accent });
  // Wordmark
  page.drawCircle({ x: M + 6, y: H - 44, size: 6, color: C.accent });
  text(page, f.bold, "SideKick", M + 18, H - 48, 12, C.ink);
  // Self-reported tag, top right
  const tag = "SELF-REPORTED  ·  NOT VERIFIED BY SIDEKICK";
  const tw = f.bold.widthOfTextAtSize(tag, 7);
  page.drawRectangle({ x: W - M - tw - 16, y: H - 54, width: tw + 16, height: 18, borderColor: C.accent, borderWidth: 0.8, color: C.cream });
  text(page, f.bold, tag, W - M - 8, H - 48, 7, C.accent, { align: "right" });

  text(page, f.bold, o.kicker.toUpperCase(), M, H - 88, 8, C.accent);
  text(page, f.serif, o.title, M, H - 118, 28, C.ink, { max: W - 2 * M - 170 });
  o.sub.forEach((s, i) => text(page, f.sans, s, M, H - 138 - i * 13, 9.5, C.mut, { max: W - 2 * M - 180 }));
  o.right.forEach((s, i) => text(page, i === 0 ? f.bold : f.sans, s, W - M, H - 104 - i * 14, i === 0 ? 11 : 9, i === 0 ? C.ink : C.mut, { align: "right", max: 200 }));
  return H - top - 30;
}

/** Disclaimer + page number at the bottom of every page. */
function footers(doc: PDFDocument, f: Fonts, extra?: string) {
  const pages = doc.getPages();
  const paras = extra ? [...STATEMENT_DISCLAIMER, extra] : STATEMENT_DISCLAIMER;
  pages.forEach((page, i) => {
    const lines = paras.flatMap((p) => wrap(f.sans, p, 6.8, W - 2 * M));
    let y = 40 + lines.length * 8.6;
    rule(page, y + 10);
    for (const l of lines) {
      text(page, f.sans, l, M, y, 6.8, C.mut);
      y -= 8.6;
    }
    text(page, f.sans, "Made with SideKick · sidekickbooking.com", M, 22, 7, C.mut);
    text(page, f.sans, `Page ${i + 1} of ${pages.length}`, W - M, 22, 7, C.mut, { align: "right" });
  });
}

/** Room the footer takes, so tables know when to start a new page. */
function footerTop(f: Fonts, extra?: string) {
  const paras = extra ? [...STATEMENT_DISCLAIMER, extra] : STATEMENT_DISCLAIMER;
  return 40 + paras.flatMap((p) => wrap(f.sans, p, 6.8, W - 2 * M)).length * 8.6 + 26;
}

type Col = { label: string; x: number; align: Align; w: number };

function tableHead(page: PDFPage, f: Fonts, cols: Col[], y: number) {
  page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 20, color: C.sand });
  for (const c of cols) text(page, f.bold, c.label.toUpperCase(), c.x, y, 7, C.mut, { align: c.align, max: c.w });
  return y - 22;
}

function row(page: PDFPage, f: Fonts, cols: Col[], cells: string[], y: number, opts: { bold?: boolean } = {}) {
  cols.forEach((c, i) => text(page, opts.bold ? f.bold : f.sans, cells[i] ?? "", c.x, y, 9, C.ink, { align: c.align, max: c.w }));
  rule(page, y - 7);
  return y - 20;
}

export async function statementPdf(d: StatementInput) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Earnings statement, ${d.period.label}`);
  doc.setAuthor(d.proName || d.businessName);
  doc.setSubject("Self-reported earnings summary from SideKick booking records. Not verified by SideKick Booking LLC.");
  doc.setProducer("SideKick");
  doc.setCreator("SideKick (sidekickbooking.com)");
  const f = await fonts(doc);
  const bottom = footerTop(f);
  let page = doc.addPage([W, H]);
  const t = d.totals;

  let y = header(page, f, {
    kicker: "Earnings statement",
    title: d.businessName,
    sub: [
      [d.scope ? `${d.scope} · ` : "", d.proName && d.proName !== d.scope ? `Account holder: ${d.proName}` : ""].join("").replace(/ · $/, ""),
      [d.city, d.link].filter(Boolean).join(" · "),
    ].filter(Boolean),
    right: [d.period.label, `${d.period.from} to ${d.period.to}`, `Prepared ${d.preparedOn}`],
  });

  // Big total
  text(page, f.bold, "TOTAL RECORDED EARNINGS", M, y, 8, C.mut);
  text(page, f.serif, usd(t.gross), M, y - 40, 40, C.ink);
  text(page, f.sans, `${t.done} appointment${t.done === 1 ? "" : "s"} done · services, tips and no-show protection`, M, y - 58, 9, C.mut);
  y -= 86;

  // Stat tiles
  const tiles: [string, string][] = [
    ["Services", usd(t.services)],
    ["Tips", usd(t.tips)],
    ["No-show protection", usd(t.protection)],
    ["Average ticket", usd(t.done ? Math.round((t.services + t.tips) / t.done) : 0)],
  ];
  const gap = 10;
  const tw = (W - 2 * M - gap * 3) / 4;
  tiles.forEach(([k, v], i) => {
    const x = M + i * (tw + gap);
    page.drawRectangle({ x, y: y - 46, width: tw, height: 52, borderColor: C.line, borderWidth: 0.75 });
    text(page, f.sans, k, x + 10, y - 12, 8, C.mut, { max: tw - 20 });
    text(page, f.serif, v, x + 10, y - 34, 17, C.ink, { max: tw - 20 });
  });
  y -= 76;

  // How it was paid
  text(page, f.serif, "How it was paid", M, y, 15, C.ink);
  y -= 22;
  const pc: Col[] = [
    { label: "", x: M + 8, align: "left", w: 400 },
    { label: "", x: W - M - 8, align: "right", w: 120 },
  ];
  const paid: [string, number][] = [
    ["Deposits paid by card through Stripe (applied to done appointments)", t.depositsApplied],
    ["Kept deposits and no-show / late-cancel fees charged through Stripe", t.protection],
    ["Paid at the shop: balance and tips marked done (not processed by SideKick)", t.paidInPerson],
  ];
  for (const [k, v] of paid) y = row(page, f, pc, [k, usd(v)], y);
  y = row(page, f, pc, ["Total recorded", usd(t.gross)], y, { bold: true });
  text(page, f.sans, `Card total through Stripe: ${usd(throughStripe(t))}, before Stripe fees.`, M + 8, y + 2, 8, C.mut);
  y -= 26;

  // Activity
  text(page, f.serif, "Activity", M, y, 15, C.ink);
  y -= 22;
  y = row(page, f, pc, ["Appointments done", String(t.done)], y);
  y = row(page, f, pc, ["No-shows", String(t.noShows)], y);
  y = row(page, f, pc, ["Cancellations", String(t.cancelled)], y);
  y -= 14;

  // By month
  const cols: Col[] = [
    { label: "Month", x: M + 8, align: "left", w: 130 },
    { label: "Done", x: M + 200, align: "right", w: 50 },
    { label: "Services", x: M + 280, align: "right", w: 80 },
    { label: "Tips", x: M + 350, align: "right", w: 70 },
    { label: "Protection", x: M + 430, align: "right", w: 80 },
    { label: "Total", x: W - M - 8, align: "right", w: 80 },
  ];
  const newPage = () => {
    page = doc.addPage([W, H]);
    text(page, f.bold, "SideKick", M, H - 48, 10, C.accent);
    text(page, f.sans, `${d.businessName} · Earnings statement · ${d.period.label}`, W - M, H - 48, 8, C.mut, { align: "right", max: 380 });
    return H - 84;
  };
  if (y - 70 < bottom) y = newPage();
  text(page, f.serif, "By month", M, y, 15, C.ink);
  y -= 26;
  y = tableHead(page, f, cols, y);
  for (const m of d.months) {
    if (y < bottom) {
      { const top = newPage(); y = tableHead(page, f, cols, top); }
    }
    y = row(page, f, cols, [m.label, String(m.t.done), usd(m.t.services), usd(m.t.tips), usd(m.t.protection), usd(m.t.gross)], y);
  }
  if (y < bottom) { const top = newPage(); y = tableHead(page, f, cols, top); }
  row(page, f, cols, ["Total", String(t.done), usd(t.services), usd(t.tips), usd(t.protection), usd(t.gross)], y, { bold: true });

  footers(doc, f);
  return doc.save();
}

export async function payoutPdf(d: PayoutInput) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Chair payout report, ${d.period.label}`);
  doc.setAuthor(d.proName || d.businessName);
  doc.setSubject("Self-reported payout estimate from SideKick booking records. Not verified by SideKick Booking LLC.");
  doc.setProducer("SideKick");
  doc.setCreator("SideKick (sidekickbooking.com)");
  const f = await fonts(doc);
  const bottom = footerTop(f, PAYOUT_DISCLAIMER);
  let page = doc.addPage([W, H]);

  let y = header(page, f, {
    kicker: "Chair payout report",
    title: d.businessName,
    sub: [d.proName ? `Shop owner: ${d.proName}` : "", [d.city, d.link].filter(Boolean).join(" · ")].filter(Boolean),
    right: [d.period.label, `${d.period.from} to ${d.period.to}`, `Prepared ${d.preparedOn}`],
  });

  const tiles: [string, string][] = [
    ["Team took in", usd(d.sum.gross)],
    ["Shop's cut (est.)", usd(d.sum.cut)],
    ["Team's share (est.)", usd(d.sum.payout)],
  ];
  const gap = 10;
  const tw = (W - 2 * M - gap * 2) / 3;
  tiles.forEach(([k, v], i) => {
    const x = M + i * (tw + gap);
    page.drawRectangle({ x, y: y - 52, width: tw, height: 58, borderColor: i === 1 ? C.accent : C.line, borderWidth: 0.75 });
    text(page, f.sans, k, x + 12, y - 12, 8, C.mut);
    text(page, f.serif, v, x + 12, y - 38, 20, C.ink, { max: tw - 24 });
  });
  y -= 86;

  const cols: Col[] = [
    { label: "Team member", x: M + 8, align: "left", w: 112 },
    { label: "Done", x: M + 160, align: "right", w: 36 },
    { label: "Took in", x: M + 232, align: "right", w: 70 },
    { label: "How the shop is paid", x: M + 246, align: "left", w: 128 },
    { label: "Shop's cut", x: M + 440, align: "right", w: 60 },
    { label: "Their share", x: W - M - 8, align: "right", w: 60 },
  ];
  const newPage = () => {
    page = doc.addPage([W, H]);
    text(page, f.bold, "SideKick", M, H - 48, 10, C.accent);
    text(page, f.sans, `${d.businessName} · Chair payout report · ${d.period.label}`, W - M, H - 48, 8, C.mut, { align: "right", max: 380 });
    return H - 84;
  };
  text(page, f.serif, "By chair", M, y, 15, C.ink);
  y -= 26;
  y = tableHead(page, f, cols, y);
  for (const l of d.lines) {
    if (y < bottom + 10) { const top = newPage(); y = tableHead(page, f, cols, top); }
    const name = `${l.person.name}${l.person.role === "owner" ? " (owner)" : ""}${!l.person.active ? " (left)" : ""}`;
    y = row(page, f, cols, [name, String(l.t.done), usd(l.t.gross), l.how, l.person.role === "owner" ? "—" : usd(l.shopCut), usd(l.payout)], y);
  }
  if (y < bottom + 10) { const top = newPage(); y = tableHead(page, f, cols, top); }
  y = row(page, f, cols, ["Total", String(d.lines.reduce((s, l) => s + l.t.done, 0)), usd(d.sum.gross), "", usd(d.sum.cut), usd(d.sum.payout)], y, { bold: true });

  // Per-person breakdown of what "took in" means.
  y -= 12;
  const bc: Col[] = [
    { label: "Team member", x: M + 8, align: "left", w: 140 },
    { label: "Services", x: M + 250, align: "right", w: 80 },
    { label: "Tips", x: M + 330, align: "right", w: 70 },
    { label: "No-show prot.", x: M + 420, align: "right", w: 80 },
    { label: "Paid at shop", x: W - M - 8, align: "right", w: 80 },
  ];
  if (y - 70 < bottom) y = newPage();
  text(page, f.serif, "What each person took in", M, y, 15, C.ink);
  y -= 26;
  y = tableHead(page, f, bc, y);
  for (const l of d.lines) {
    if (y < bottom + 10) { const top = newPage(); y = tableHead(page, f, bc, top); }
    y = row(page, f, bc, [l.person.name, usd(l.t.services), usd(l.t.tips), usd(l.t.protection), usd(l.t.paidInPerson)], y);
  }
  text(page, f.sans, "Tips stay with whoever did the service; commission is on services only.", M + 8, y + 2, 8, C.mut);

  footers(doc, f, PAYOUT_DISCLAIMER);
  return doc.save();
}
