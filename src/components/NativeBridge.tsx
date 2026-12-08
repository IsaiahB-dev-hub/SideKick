"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Runs only inside the SideKick iPhone app (Capacitor puts window.Capacitor on the page).
 * - Offers booking alerts once, in plain words, then registers the phone with /api/push.
 * - Opens the right day when a pro taps an alert, or a sidekickbooking.com link that opens the app.
 * On the website it renders nothing and does nothing.
 */

type Listener = { remove: () => Promise<void> | void };
type PushPlugin = {
  checkPermissions: () => Promise<{ receive: string }>;
  requestPermissions: () => Promise<{ receive: string }>;
  register: () => Promise<void>;
  addListener: (event: string, cb: (x: never) => void) => Promise<Listener>;
};
type AppPlugin = { addListener: (event: string, cb: (x: { url: string }) => void) => Promise<Listener> };
type Cap = { isNativePlatform?: () => boolean; Plugins?: { PushNotifications?: PushPlugin; App?: AppPlugin } };

const ASKED_KEY = "sk-push-asked";

function cap(): Cap | null {
  if (typeof window === "undefined") return null;
  const c = (window as unknown as { Capacitor?: Cap }).Capacitor;
  return c?.isNativePlatform?.() ? c : null;
}

/** Keeps only links to this site, as a path, so a tapped alert can't send the app somewhere else. */
function localPath(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url, window.location.origin);
    if (u.origin !== window.location.origin) return null;
    return u.pathname + u.search + u.hash;
  } catch {
    return null;
  }
}

async function sendToken(token: string) {
  try {
    await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }), credentials: "same-origin" });
  } catch {}
}

export function NativeBridge() {
  const router = useRouter();
  const path = usePathname();
  const inProApp = path === "/app" || path.startsWith("/app/");
  const [offer, setOffer] = useState(false);

  // Tapped alerts and opened links.
  useEffect(() => {
    const c = cap();
    if (!c) return;
    const subs: Promise<Listener>[] = [];
    const push = c.Plugins?.PushNotifications;
    if (push) {
      subs.push(push.addListener("registration", ((t: { value: string }) => void sendToken(t.value)) as (x: never) => void));
      subs.push(
        push.addListener("pushNotificationActionPerformed", ((a: { notification?: { data?: { url?: string } } }) => {
          const to = localPath(a.notification?.data?.url);
          if (to) router.push(to);
        }) as (x: never) => void),
      );
    }
    const app = c.Plugins?.App;
    if (app) {
      subs.push(app.addListener("appUrlOpen", ({ url }) => {
        const to = localPath(url);
        if (to) router.push(to);
      }));
    }
    return () => {
      subs.forEach((p) => p.then((l) => l.remove()).catch(() => {}));
    };
  }, [router]);

  // Signed in to the pro app: register again if alerts are on (tokens can change), or offer them once.
  useEffect(() => {
    const push = cap()?.Plugins?.PushNotifications;
    if (!push || !inProApp) return;
    let live = true;
    push
      .checkPermissions()
      .then(({ receive }) => {
        if (!live) return;
        if (receive === "granted") void push.register();
        else if (receive === "prompt" || receive === "prompt-with-rationale") setOffer(localStorage.getItem(ASKED_KEY) !== "1");
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [inProApp]);

  if (!offer || !inProApp) return null;

  const close = () => {
    localStorage.setItem(ASKED_KEY, "1");
    setOffer(false);
  };
  const turnOn = async () => {
    close();
    const push = cap()?.Plugins?.PushNotifications;
    if (!push) return;
    const { receive } = await push.requestPermissions().catch(() => ({ receive: "denied" }));
    if (receive === "granted") await push.register();
  };

  return (
    <div className="card native-offer" role="dialog" aria-label="Booking alerts">
      <b>Get an alert when clients book, move or cancel?</b>
      <p className="sm mut" style={{ margin: "4px 0 0" }}>You can change this any time in your iPhone&rsquo;s Settings.</p>
      <div className="row mt8" style={{ gap: 8 }}>
        <button className="btn sm" type="button" onClick={turnOn}>Turn on alerts</button>
        <button className="btn ghost sm" type="button" onClick={close}>Not now</button>
      </div>
    </div>
  );
}
