import { describe, expect, it } from "vitest";
import { cleanPrivacyRequest, privacyRequestText } from "./privacy-request";

describe("cleanPrivacyRequest", () => {
  it("needs a kind and a real email", () => {
    expect(cleanPrivacyRequest({ email: "a@b.co" })).toEqual({ error: "Pick what you'd like us to do." });
    expect(cleanPrivacyRequest({ kind: "delete", email: "nope" })).toEqual({ error: "Enter an email we can reply to." });
  });
  it("cleans and lowercases", () => {
    const r = cleanPrivacyRequest({ kind: "delete", who: "client", email: " Jay@Mail.COM ", name: "  Jay   S ", phone: "", details: "a\r\n\n\n\nb" });
    expect(r).toMatchObject({ kind: "delete", who: "client", email: "jay@mail.com", name: "Jay S", details: "a\n\nb" });
  });
  it("asks for details on 'other'", () => {
    expect(cleanPrivacyRequest({ kind: "other", email: "a@b.co" })).toEqual({ error: "Tell us a little about your question." });
  });
  it("unknown who becomes other, and the text has the email", () => {
    const r = cleanPrivacyRequest({ kind: "access", who: "hacker", email: "a@b.co" });
    if ("error" in r) throw new Error(r.error);
    expect(r.who).toBe("other");
    expect(privacyRequestText(r)).toContain("Email: a@b.co");
  });
});
