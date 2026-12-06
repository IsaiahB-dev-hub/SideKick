import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assign, buildClients, clientKey, existingKeys, guessMapping, looksLikeHeader, parseCsv } from "./client-import";
import { isZip, readXlsx } from "./xlsx";

describe("parseCsv", () => {
  it("handles quotes, commas and line breaks inside quotes, and a BOM", () => {
    const rows = parseCsv('﻿Name,Phone,Notes\r\n"Lopez, Ana",602-555-1234,"Says ""hi""\nnew line"\r\n\r\nBen,,\n');
    expect(rows).toEqual([
      ["Name", "Phone", "Notes"],
      ["Lopez, Ana", "602-555-1234", 'Says "hi"\nnew line'],
      ["Ben", "", ""],
    ]);
  });
  it("detects semicolons and tabs", () => {
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("guessMapping", () => {
  it("reads Booksy / Vagaro style headers", () => {
    expect(guessMapping(["First Name", "Last Name", "Email", "Cell Phone", "Notes"])).toEqual({ name: 0, last: 1, email: 2, phone: 3, notes: 4 });
  });
  it("reads Square style headers", () => {
    expect(guessMapping(["Reference ID", "Given Name", "Family Name", "Email Address", "Phone Number", "Memo"])).toEqual({ name: 1, last: 2, email: 3, phone: 4, notes: 5 });
  });
  it("prefers a mobile number over a home one", () => {
    expect(guessMapping(["Client", "Home Phone", "Mobile Phone"]).phone).toBe(2);
  });
  it("uses one name column when there is one, and never a column twice", () => {
    expect(guessMapping(["Client Name", "Mobile Phone", "Email", "Notes"])).toEqual({ name: 0, phone: 1, email: 2, notes: 3 });
    expect(guessMapping(["First Name", "Last Name", "Full Name", "Phone"])).toEqual({ name: 2, phone: 3 });
    const m = guessMapping(["First Name", "Last Name", "Email", "Cell Phone", "Notes"]);
    const cols = Object.values(m);
    expect(new Set(cols).size).toBe(cols.length);
  });
  it("moves a column instead of copying it when the pro picks it for another field", () => {
    expect(assign({ name: 0, last: 3, notes: 3 }, "notes", 3)).toEqual({ name: 0, notes: 3 });
    expect(assign({ name: 0, phone: 1 }, "name", 1)).toEqual({ name: 1 });
    expect(assign({ name: 0, last: 1 }, "name", undefined)).toEqual({});
  });
  it("reads a plain spreadsheet", () => {
    expect(guessMapping(["Name", "Phone"])).toEqual({ name: 0, phone: 1 });
  });
  it("tells a header row from a client row", () => {
    expect(looksLikeHeader(["Name", "Phone"])).toBe(true);
    expect(looksLikeHeader(["Ana", "6025551234"])).toBe(false);
  });
});

describe("buildClients", () => {
  it("joins first and last names, drops nameless rows and repeats, and keeps only valid emails", () => {
    const { clients, noName, repeats } = buildClients(
      [
        ["Ana", "Lopez", "(602) 555-1234", "ANA@x.com", "fade"],
        ["", "", "602 555 0000", "", ""],
        ["Ana", "L.", "+1 602-555-1234", "", ""],
        ["Ben", "", "", "not-an-email", ""],
      ],
      { name: 0, last: 1, phone: 2, email: 3, notes: 4 },
    );
    expect(clients).toEqual([
      { name: "Ana Lopez", phone: "(602) 555-1234", email: "ana@x.com", notes: "fade" },
      { name: "Ben", phone: "", email: "", notes: "" },
    ]);
    expect(noName).toBe(1);
    expect(repeats).toBe(1);
  });
  it("matches an existing client by phone, email or name", () => {
    const keys = new Set(existingKeys({ name: "Ana  Lopez", phone_digits: "6025551234", email: "a@x.com" }));
    expect(keys.has(clientKey({ name: "Someone", phone: "602.555.1234", email: "" }))).toBe(true);
    expect(keys.has(clientKey({ name: "Someone", phone: "", email: "A@x.com" }))).toBe(true);
    expect(keys.has(clientKey({ name: "ana lopez", phone: "", email: "" }))).toBe(true);
    expect(keys.has(clientKey({ name: "Ana Lopez", phone: "4805550000", email: "" }))).toBe(false);
  });
});

describe("readXlsx", () => {
  it("reads the first sheet of a real Excel file", async () => {
    const buf = readFileSync(join(__dirname, "__fixtures__", "clients.xlsx"));
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    expect(isZip(ab)).toBe(true);
    const rows = await readXlsx(ab);
    expect(rows[0]).toEqual(["First Name", "Last Name", "Mobile Phone", "Email", "Notes"]);
    expect(rows[1]).toEqual(["Ana", "Lopez", "6025551234", "ana@example.com", "Fade, #2 on sides"]);
    expect(rows[2]).toEqual(["Ben & Co", "", "(602) 555-9999"]);
    expect(rows[3]).toEqual(["Cara", "", "", "cara@x.io", "Likes <tea>"]);
    const { clients } = buildClients(rows.slice(1), guessMapping(rows[0]));
    expect(clients.map((c) => c.name)).toEqual(["Ana Lopez", "Ben & Co", "Cara"]);
  });
});
