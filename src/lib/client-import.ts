// Turns a client list exported from another booking app (Booksy, Square, Vagaro, Fresha,
// GlossGenius, or any spreadsheet) into SideKick clients. Pure functions, so it runs in the
// browser for the preview and on the server for the real import.

import { digitsOnly } from "./text";

/** name is the name column; last is an optional second column (last name) added after it. */
export type Field = "name" | "last" | "phone" | "email" | "notes";
export type Mapping = Partial<Record<Field, number>>;
export type ImportClient = { name: string; phone: string; email: string; notes: string };

export const MAX_IMPORT = 5000;

export const FIELD_LABELS: Record<Field, string> = {
  name: "Name",
  last: "Last name",
  phone: "Phone",
  email: "Email",
  notes: "Notes",
};

/** Reads CSV (comma, semicolon or tab separated), with quotes, line breaks inside quotes and an Excel BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const sep = [",", ";", "\t"].sort((a, b) => count(b) - count(a))[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z]/g, "");

// Header names seen in exports from the common apps, most specific first.
const GUESS: [Field | "first", RegExp][] = [
  ["first", /^(first|firstname|givenname|fname|clientfirstname|customerfirstname|forename)$/],
  ["last", /^(last|lastname|surname|familyname|lname|clientlastname|customerlastname)$/],
  ["name", /^(name|fullname|client|clientname|customer|customername|contact|contactname|displayname)$/],
  ["phone", /^(mobile|mobilephone|mobilenumber|cell|cellphone|cellnumber|phone|phonenumber|telephone|tel|primaryphone|contactnumber|clientphone|customerphone|mobilephonenumber)$/],
  ["email", /^(email|emailaddress|mail|clientemail|customeremail|primaryemail)$/],
  ["notes", /^(notes?|memo|clientnotes?|customernotes?|comments?|internalnotes?|alertnotes?)$/],
];

/**
 * Guesses which column holds which field from the header row. Each column is used at most once.
 * A single name column wins; otherwise first and last name columns are joined.
 */
export function guessMapping(headers: string[]): Mapping {
  const keys = headers.map(norm);
  const found: Partial<Record<Field | "first", number>> = {};
  const used = () => Object.values(found);
  for (const [field, re] of GUESS) {
    const i = keys.findIndex((k, idx) => re.test(k) && !used().includes(idx));
    if (i >= 0) found[field] = i;
  }
  // Looser second pass: "Phone (mobile)", "Home Phone", "E-mail 1" and so on.
  const loose: [Field, RegExp][] = [
    ["phone", /mobile|cell/],
    ["phone", /phone/],
    ["email", /mail/],
    ["notes", /note|memo/],
  ];
  for (const [field, re] of loose) {
    if (found[field] !== undefined) continue;
    const i = keys.findIndex((k, idx) => re.test(k) && !used().includes(idx));
    if (i >= 0) found[field] = i;
  }
  const m: Mapping = {};
  if (found.name !== undefined) m.name = found.name;
  else if (found.first !== undefined) {
    m.name = found.first;
    if (found.last !== undefined) m.last = found.last;
  } else if (found.last !== undefined) m.name = found.last;
  for (const f of ["phone", "email", "notes"] as const) if (found[f] !== undefined) m[f] = found[f];
  return m;
}

/** Puts a column on one field and takes it off any other field, so no column is used twice. */
export function assign(m: Mapping, field: Field, col: number | undefined): Mapping {
  const next: Mapping = {};
  for (const [f, c] of Object.entries(m) as [Field, number][]) if (f !== field && c !== col) next[f] = c;
  if (col !== undefined) next[field] = col;
  if (next.name === undefined) delete next.last;
  return next;
}

/** True when the first row looks like column names rather than a client. */
export function looksLikeHeader(row: string[]) {
  const m = guessMapping(row);
  return Object.keys(m).length > 0 && !row.some((c) => /@/.test(c) || digitsOnly(c).length >= 7);
}

const clean = (s: string | undefined, max: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Applies a mapping to the data rows and drops rows with no name and repeats inside the file. */
export function buildClients(rows: string[][], m: Mapping): { clients: ImportClient[]; noName: number; repeats: number } {
  const clients: ImportClient[] = [];
  const seen = new Set<string>();
  let noName = 0;
  let repeats = 0;
  for (const r of rows) {
    const at = (f: Field) => (m[f] === undefined ? "" : r[m[f]!]);
    const name = clean([at("name"), m.last !== m.name ? at("last") : ""].filter((s) => s && s.trim()).join(" "), 80);
    const email = clean(at("email"), 120).toLowerCase();
    const phone = clean(at("phone"), 30);
    if (!name || !/[a-z0-9]/i.test(name)) {
      noName++;
      continue;
    }
    const key = clientKey({ name, phone, email });
    if (seen.has(key)) {
      repeats++;
      continue;
    }
    seen.add(key);
    clients.push({ name, phone, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "", notes: clean(at("notes"), 2000) });
    if (clients.length >= MAX_IMPORT) break;
  }
  return { clients, noName, repeats };
}

/** How two clients are judged the same person: phone first, then email, then name. */
export function clientKey(c: { name: string; phone: string; email: string }) {
  const d = digitsOnly(c.phone);
  if (d.length >= 7) return `p:${d}`;
  if (c.email) return `e:${c.email.toLowerCase()}`;
  return `n:${c.name.toLowerCase().replace(/\s+/g, " ").trim()}`;
}

/** Every key a client already in SideKick can be matched on. */
export function existingKeys(c: { name: string; phone_digits: string; email: string }) {
  const keys: string[] = [];
  if (c.phone_digits.length >= 7) keys.push(`p:${c.phone_digits}`);
  if (c.email) keys.push(`e:${c.email.toLowerCase()}`);
  keys.push(`n:${c.name.toLowerCase().replace(/\s+/g, " ").trim()}`);
  return keys;
}
