// Printable station cards: a pro's QR code that clients scan at the chair to open their booking page.
// Drawn with pdf-lib (standard fonts, no network), Linen look so it prints cleanly on any home printer.
import { PDFDocument, rgb, StandardFonts, degrees, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";

export const CARD_SIZES = ["sticker", "tent", "card"] as const;
export type CardSize = (typeof CARD_SIZES)[number];

export const CARD_SIZE_INFO: Record<CardSize, { label: string; detail: string; file: string }> = {
  sticker: { label: "Mirror sticker", detail: "Two 4 × 4 in stickers per sheet. Print on full-sheet sticker paper and cut.", file: "mirror-stickers" },
  tent: { label: "Table tent", detail: "Fold a letter sheet in half so it stands at your station.", file: "table-tent" },
  card: { label: "Business cards", detail: "Ten 3.5 × 2 in cards per sheet. Print on cardstock and cut.", file: "business-cards" },
};

export function isCardSize(v: unknown): v is CardSize {
  return typeof v === "string" && (CARD_SIZES as readonly string[]).includes(v);
}

export type StationCardInput = {
  title: string; // big name on the card
  sub: string; // small line under it ("" for none)
  url: string; // full booking link the QR opens
};

const IN = 72;
const W = 8.5 * IN; // US Letter
const H = 11 * IN;

const C = {
  ink: rgb(0.114, 0.098, 0.086), // #1d1916
  mut: rgb(0.416, 0.38, 0.345), // #6a6158
  cream: rgb(0.969, 0.953, 0.933), // #f7f3ee
  paper: rgb(1, 0.992, 0.98), // #fffdfa
  line: rgb(0.89, 0.85, 0.8), // #e3d9cc
  acc: rgb(0.722, 0.267, 0.173), // #b8442c
  red: rgb(0.973, 0.314, 0.184), // #f8502f
  red2: rgb(1, 0.357, 0.227), // #ff5b3a
  guide: rgb(0.6, 0.56, 0.52),
};

type Fonts = { serif: PDFFont; italic: PDFFont; sans: PDFFont; bold: PDFFont };

/** Standard PDF fonts only cover Latin text: drop any character they can't draw (emoji, other scripts). */
export function printable(f: PDFFont, s: string) {
  let out = "";
  for (const ch of s.normalize("NFC")) {
    try {
      f.encodeText(ch);
      out += ch;
    } catch {
      const plain = ch.normalize("NFKD").replace(/[̀-ͯ]/g, "");
      try {
        if (plain && plain !== ch) {
          f.encodeText(plain);
          out += plain;
        }
      } catch {
        /* skip it */
      }
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

/** Shrinks text until it fits the width (down to a floor), then trims with an ellipsis. */
function fit(f: PDFFont, s: string, size: number, max: number, min = size * 0.55) {
  let sz = size;
  while (sz > min && f.widthOfTextAtSize(s, sz) > max) sz -= 0.5;
  let t = s;
  while (t.length > 1 && f.widthOfTextAtSize(t, sz) > max) t = t.slice(0, -2).trimEnd() + "…";
  return { t, sz };
}

type Box = { x: number; y: number; w: number; h: number; rot?: boolean };

/** Draws text centered horizontally in a box; `y` is measured from the box top. Handles 180° boxes. */
function center(page: PDFPage, box: Box, f: PDFFont, s: string, size: number, yFromTop: number, color = C.ink, max = box.w - 24) {
  const { t, sz } = fit(f, s, size, max);
  const tw = f.widthOfTextAtSize(t, sz);
  if (box.rot) {
    page.drawText(t, { x: box.x + box.w / 2 + tw / 2, y: box.y + yFromTop, size: sz, font: f, color, rotate: degrees(180) });
  } else {
    page.drawText(t, { x: box.x + box.w / 2 - tw / 2, y: box.y + box.h - yFromTop, size: sz, font: f, color });
  }
  return sz;
}

/** Point inside a box, from its top-left, honoring a 180° turn. */
function at(box: Box, dx: number, dyFromTop: number) {
  return box.rot ? { x: box.x + box.w - dx, y: box.y + dyFromTop } : { x: box.x + dx, y: box.y + box.h - dyFromTop };
}

/** QR modules as filled squares, `size` points wide, top-left at (dx, dy) in the box. */
function qr(page: PDFPage, box: Box, url: string, dx: number, dy: number, size: number) {
  const m = QRCode.create(url, { errorCorrectionLevel: "M" }).modules;
  const n = m.size;
  const quiet = 2; // white margin in modules, inside a white tile
  const cell = size / (n + quiet * 2);
  const o = at(box, dx, dy);
  const tileX = box.rot ? o.x - size : o.x;
  const tileY = box.rot ? o.y : o.y - size;
  page.drawRectangle({ x: tileX, y: tileY, width: size, height: size, color: rgb(1, 1, 1), borderColor: C.line, borderWidth: 0.75 });
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!m.get(r, c)) {
        c++;
        continue;
      }
      let run = 1;
      while (c + run < n && m.get(r, c + run)) run++;
      // Unrotated: row r runs left→right from the top. Rotated 180°: mirror both axes.
      const x = box.rot ? tileX + size - (quiet + c + run) * cell : tileX + (quiet + c) * cell;
      const y = box.rot ? tileY + (quiet + r) * cell : tileY + size - (quiet + r + 1) * cell;
      page.drawRectangle({ x, y, width: run * cell + 0.05, height: cell + 0.05, color: C.ink });
      c += run;
    }
  }
}

/** Rounded rect as an SVG path (pdf-lib drawSvgPath uses SVG's y-down coordinates). */
function rr(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

/** The SideKick app icon (flat version) `size` points wide, top-left at (dx, dy) in the box. */
function icon(page: PDFPage, box: Box, dx: number, dy: number, size: number) {
  const s = size / 512;
  const o = at(box, dx, dy);
  // drawSvgPath's origin is the path's top-left; for a 180° box, start from the far corner and turn.
  const base = box.rot ? { x: o.x, y: o.y, rotate: degrees(180) } : { x: o.x, y: o.y };
  const p = (d: string, opt: Record<string, unknown>) => page.drawSvgPath(d, { ...base, scale: s, ...opt });
  p(rr(0, 0, 512, 512, 114), { color: C.red });
  p(rr(96, 136, 320, 284, 70), { color: C.cream });
  for (const x of [170, 290]) p(rr(x, 80, 52, 112, 26), { color: C.cream, borderColor: C.red, borderWidth: 22 });
  p("M176 290 L234 346 L340 236", { borderColor: C.red2, borderWidth: 58, borderLineCap: 1 });
}

/** "Side" + italic "Kick", centered, top at yFromTop. */
function wordmark(page: PDFPage, box: Box, f: Fonts, size: number, yFromTop: number, withIcon = true) {
  const a = "Side";
  const b = "Kick";
  const iw = withIcon ? size * 1.15 : 0;
  const gap = withIcon ? size * 0.3 : 0;
  const total = iw + gap + f.serif.widthOfTextAtSize(a, size) + f.italic.widthOfTextAtSize(b, size);
  const left = (box.w - total) / 2;
  if (withIcon) icon(page, box, left, yFromTop - size * 0.92, iw);
  const ax = left + iw + gap;
  const bx = ax + f.serif.widthOfTextAtSize(a, size);
  const base = (dx: number) => at(box, dx, yFromTop);
  const opt = box.rot ? { rotate: degrees(180) } : {};
  page.drawText(a, { ...base(ax), size, font: f.serif, color: C.ink, ...opt });
  page.drawText(b, { ...base(bx), size, font: f.italic, color: C.acc, ...opt });
}

function dashed(page: PDFPage, x1: number, y1: number, x2: number, y2: number) {
  page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.5, color: C.guide, dashArray: [4, 4] });
}

function note(page: PDFPage, f: Fonts, s: string, y = 18) {
  const sz = 7.5;
  page.drawText(s, { x: W / 2 - f.sans.widthOfTextAtSize(s, sz) / 2, y, size: sz, font: f.sans, color: C.guide });
}

/** One stand-up panel (mirror sticker or table tent face), content centered top to bottom. */
function panel(page: PDFPage, f: Fonts, box: Box, d: StationCardInput, scale: number, qrIn = 2.15) {
  page.drawRectangle({ x: box.x, y: box.y, width: box.w, height: box.h, color: C.cream });
  const k = scale;
  const qs = qrIn * IN * k;
  const title = printable(f.serif, d.title);
  const sub = printable(f.sans, d.sub);
  const height = 35 * k + 30 * k + (sub ? 14 * k : 0) + 10 * k + qs + 24 * k + 15 * k;
  let y = Math.max(16, (box.h - height) / 2);
  wordmark(page, box, f, 13 * k, y + 13 * k);
  y += 35 * k;
  const ts = center(page, box, f.serif, title, 24 * k, y + 20 * k, C.ink);
  y += Math.max(ts, 24 * k) + 6 * k;
  if (sub) {
    center(page, box, f.sans, sub, 10 * k, y + 10 * k, C.mut);
    y += 14 * k;
  }
  y += 10 * k;
  qr(page, box, d.url, (box.w - qs) / 2, y, qs);
  y += qs + 24 * k;
  center(page, box, f.bold, "Scan to book", 17 * k, y, C.acc);
  center(page, box, f.sans, printable(f.sans, d.url.replace(/^https?:\/\//, "")), 9 * k, y + 15 * k, C.mut);
}

/** Splits text into at most two lines that fit `max` at `size`, ellipsizing the second. */
function twoLines(f: PDFFont, s: string, size: number, max: number) {
  if (f.widthOfTextAtSize(s, size) <= max) return [s];
  const words = s.split(" ");
  let a = "";
  while (words.length && f.widthOfTextAtSize((a + " " + words[0]).trim(), size) <= max) a = (a + " " + words.shift()).trim();
  if (!a) return [fit(f, s, size, max, size).t];
  return [a, fit(f, words.join(" "), size, max, size).t];
}

async function fonts(doc: PDFDocument): Promise<Fonts> {
  return {
    serif: await doc.embedFont(StandardFonts.TimesRoman),
    italic: await doc.embedFont(StandardFonts.TimesRomanItalic),
    sans: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
}

function stickers(page: PDFPage, f: Fonts, d: StationCardInput) {
  const s = 4 * IN;
  const x = (W - s) / 2;
  for (const y of [H - 0.75 * IN - s, 0.75 * IN]) {
    const box = { x, y, w: s, h: s };
    panel(page, f, box, d, 0.9, 2.3);
    page.drawRectangle({ x, y, width: s, height: s, borderColor: C.guide, borderWidth: 0.5, borderDashArray: [4, 4] });
  }
  note(page, f, "Print at 100% (Actual size) on sticker paper. Cut on the dashed lines. Stick it on your mirror or station.");
}

function tent(page: PDFPage, f: Fonts, d: StationCardInput) {
  const half = H / 2;
  // Top half is upside down, so both faces read right side up once folded into an A-frame.
  panel(page, f, { x: 0, y: half, w: W, h: half, rot: true }, d, 1.12);
  panel(page, f, { x: 0, y: 0, w: W, h: half }, d, 1.12);
  dashed(page, 0, half, W, half);
  const t = "fold here";
  page.drawText(t, { x: W - 24 - f.sans.widthOfTextAtSize(t, 7), y: half + 4, size: 7, font: f.sans, color: C.guide });
  note(page, f, "Print at 100% (Actual size), on cardstock if you have it. Fold on the dashed line and stand it up.", 8);
}

function cards(page: PDFPage, f: Fonts, d: StationCardInput) {
  const cw = 3.5 * IN;
  const ch = 2 * IN;
  const left = 0.75 * IN;
  const top = H - 0.5 * IN;
  const title = printable(f.serif, d.title);
  const sub = printable(f.sans, d.sub);
  const link = printable(f.sans, d.url.replace(/^https?:\/\//, ""));
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 2; c++) {
      const box = { x: left + c * cw, y: top - (r + 1) * ch, w: cw, h: ch };
      page.drawRectangle({ x: box.x, y: box.y, width: cw, height: ch, color: C.cream });
      page.drawRectangle({ x: box.x, y: box.y, width: cw, height: 4, color: C.red });
      const qs = 1.42 * IN;
      qr(page, box, d.url, cw - qs - 14, (ch - qs) / 2 - 2, qs);
      // Left column: brand, name, call to action, link.
      const colW = cw - qs - 14 - 14 - 12;
      const tx = box.x + 14;
      icon(page, box, 14, 16, 15);
      page.drawText("Side", { x: tx + 20, y: box.y + ch - 28, size: 11, font: f.serif, color: C.ink });
      page.drawText("Kick", { x: tx + 20 + f.serif.widthOfTextAtSize("Side", 11), y: box.y + ch - 28, size: 11, font: f.italic, color: C.acc });
      const tsz = f.serif.widthOfTextAtSize(title, 16) <= colW ? 16 : 13;
      const lines = twoLines(f.serif, title, tsz, colW);
      lines.forEach((ln, i) => page.drawText(ln, { x: tx, y: box.y + ch - 56 - i * (tsz + 1), size: tsz, font: f.serif, color: C.ink }));
      if (sub) {
        const st = fit(f.sans, sub, 8, colW, 6);
        page.drawText(st.t, { x: tx, y: box.y + ch - 56 - lines.length * (tsz + 1) - 3, size: st.sz, font: f.sans, color: C.mut });
      }
      page.drawText("Scan to book", { x: tx, y: box.y + 40, size: 12, font: f.bold, color: C.acc });
      const lt = fit(f.sans, link, 7.5, colW, 5);
      page.drawText(lt.t, { x: tx, y: box.y + 26, size: lt.sz, font: f.sans, color: C.mut });
    }
  }
  // Cut guides in the margins.
  for (const x of [left, left + cw, left + 2 * cw]) {
    page.drawLine({ start: { x, y: H - 0.15 * IN }, end: { x, y: H - 0.4 * IN }, thickness: 0.5, color: C.guide });
    page.drawLine({ start: { x, y: 0.15 * IN }, end: { x, y: 0.4 * IN }, thickness: 0.5, color: C.guide });
  }
  for (let r = 0; r <= 5; r++) {
    const y = top - r * ch;
    page.drawLine({ start: { x: 0.3 * IN, y }, end: { x: 0.6 * IN, y }, thickness: 0.5, color: C.guide });
    page.drawLine({ start: { x: W - 0.6 * IN, y }, end: { x: W - 0.3 * IN, y }, thickness: 0.5, color: C.guide });
  }
  note(page, f, "Print at 100% (Actual size) on cardstock. Cut on the guide marks. Fits 10-up business card sheets.", 8);
}

export async function stationCardPdf(size: CardSize, d: StationCardInput) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${CARD_SIZE_INFO[size].label} – SideKick`);
  doc.setCreator("SideKick");
  const f = await fonts(doc);
  const page = doc.addPage([W, H]);
  if (size === "sticker") stickers(page, f, d);
  else if (size === "tent") tent(page, f, d);
  else cards(page, f, d);
  return doc.save();
}
