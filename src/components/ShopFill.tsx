"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Homepage scroll scene: a row of empty chairs that fill with clients as the visitor scrolls.
 * Pure illustration with sample bookings. Respects reduced motion (shows the full shop, no movement).
 */
const SEATS = [
  { time: "9:00", what: "Signature cut", how: "Booking link", tone: "a" },
  { time: "10:00", what: "Fade + beard", how: "Instagram DM", tone: "b" },
  { time: "11:00", what: "Color touch-up", how: "Deposit paid", tone: "c" },
  { time: "12:30", what: "Braids", how: "Booking link", tone: "d" },
  { time: "2:00", what: "Gel manicure", how: "Rebooked", tone: "b" },
  { time: "3:30", what: "Beard trim", how: "Deposit paid", tone: "a" },
];

function Station({ on, i, tone }: { on: boolean; i: number; tone: string }) {
  return (
    <svg viewBox="0 0 160 250" className={`sf-st${on ? " on" : ""}`} style={{ ["--d" as string]: `${i * 40}ms` }} aria-hidden="true">
      <defs>
        <linearGradient id={`sfm${i}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="sf-m1" />
          <stop offset="1" className="sf-m2" />
        </linearGradient>
      </defs>
      <circle className="sf-glow" cx="80" cy="12" r="26" />
      <rect className="sf-lamp" x="66" y="4" width="28" height="6" rx="3" />
      <path className="sf-mirror" d="M28 132V62a52 52 0 0 1 104 0v70z" fill={`url(#sfm${i})`} />
      <path className="sf-shine" d="M44 120V66a36 36 0 0 1 20-32" />
      <rect className="sf-ch" x="50" y="140" width="60" height="58" rx="14" />
      <g className={`sf-p t-${tone}`}>
        <path className="sf-cape" d="M38 212c0-30 16-50 42-50s42 20 42 50z" />
        <circle className="sf-head" cx="80" cy="140" r="21" />
        <path className="sf-neck" d="M67 164q13 9 26 0" />
      </g>
      <rect className="sf-ch" x="40" y="196" width="80" height="16" rx="8" />
      <rect className="sf-ch2" x="74" y="212" width="12" height="22" rx="3" />
      <ellipse className="sf-ch2" cx="80" cy="238" rx="34" ry="6" />
    </svg>
  );
}

export function ShopFill() {
  const ref = useRef<HTMLElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setN(SEATS.length));
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const run = r.height - window.innerHeight;
      const p = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 1;
      // Leave a little empty time at the start and a full shop at the end.
      setN(Math.min(SEATS.length, Math.max(0, Math.floor(((p - 0.08) / 0.8) * (SEATS.length + 0.999)))));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section className="sf" ref={ref} aria-label="Your shop filling up">
      <div className="sf-stick">
        <div className="sf-head-row">
          <h2>Empty chairs <em>to a full day.</em></h2>
          <p className="sf-count" aria-live="polite">
            <b>{n}</b>/{SEATS.length} <span>booked today</span>
          </p>
        </div>
        <div className="sf-row">
          {SEATS.map((s, i) => (
            <div className={`sf-seat${i < n ? " on" : ""}`} key={s.time}>
              <Station on={i < n} i={i} tone={s.tone} />
              <div className="sf-tag">
                <b>{s.time}</b>
                <span className="sf-what">{i < n ? s.what : "Open"}</span>
                <span className="sf-how">{i < n ? s.how : " "}</span>
              </div>
            </div>
          ))}
        </div>
        <p className="sf-note">Clients book themselves while you work. Sample day shown.</p>
      </div>
    </section>
  );
}
