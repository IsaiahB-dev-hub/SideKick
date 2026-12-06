import { describe, expect, it } from "vitest";
import { canonicalRedirect } from "./canonical-host";

const base = { siteUrl: "https://sidekickbooking.com", vercelEnv: "production", search: "" };

describe("canonicalRedirect", () => {
  it("sends old vercel.app pages to the real domain, keeping path and query", () => {
    expect(canonicalRedirect({ ...base, host: "side-kick-phi.vercel.app", pathname: "/dwayne", search: "?service=1" })).toBe(
      "https://sidekickbooking.com/dwayne?service=1",
    );
  });
  it("never redirects api routes (Stripe, ManyChat)", () => {
    expect(canonicalRedirect({ ...base, host: "side-kick-phi.vercel.app", pathname: "/api/stripe/webhook" })).toBeNull();
    expect(canonicalRedirect({ ...base, host: "side-kick-phi.vercel.app", pathname: "/api/manychat" })).toBeNull();
  });
  it("leaves the real domain, www, previews and unset config alone", () => {
    expect(canonicalRedirect({ ...base, host: "sidekickbooking.com", pathname: "/" })).toBeNull();
    expect(canonicalRedirect({ ...base, host: "www.sidekickbooking.com", pathname: "/" })).toBeNull();
    expect(canonicalRedirect({ ...base, vercelEnv: "preview", host: "side-kick-git-x.vercel.app", pathname: "/" })).toBeNull();
    expect(canonicalRedirect({ ...base, siteUrl: "https://side-kick-phi.vercel.app", host: "side-kick-phi.vercel.app", pathname: "/" })).toBeNull();
    expect(canonicalRedirect({ ...base, siteUrl: undefined, host: "side-kick-phi.vercel.app", pathname: "/" })).toBeNull();
  });
});
