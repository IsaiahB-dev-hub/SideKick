/**
 * The SideKick iPhone app (mobile/ folder, Capacitor) adds this word to its user agent,
 * so the server can tell when a page is shown inside the app.
 *
 * Apple rule (App Store Review Guideline 3.1.1 / 3.1.3): inside the iPhone app we never
 * sell plans or the setup service, and never point pros to buy them somewhere else.
 * Pros sign in with an account they already have. Everything to do with buying stays on the website.
 */
export const NATIVE_APP_UA = "SideKickApp";

/** True when the user agent belongs to the SideKick iPhone (or later Android) app. */
export function isNativeAppUA(ua: string | null | undefined): boolean {
  return !!ua && ua.includes(NATIVE_APP_UA);
}

/** Shown in the app where the website would offer a plan or checkout. Neutral on purpose: no links, no prices. */
export const NATIVE_NO_PURCHASE = "Plans can't be bought or changed in the iPhone app.";
