"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** Craft chips on the sample pages: arrows to scroll left/right, edge fades, and the current craft kept in view. */
export function DemoTrades({ trades, current }: { trades: { slug: string; label: string }[]; current: string }) {
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const update = () => setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    const on = el.querySelector<HTMLElement>("a.on");
    if (on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [current]);

  const nudge = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: still ? "auto" : "smooth" });
  };

  return (
    <nav className={`dm-trades${edge.left ? " l" : ""}${edge.right ? " r" : ""}`} aria-label="See another craft">
      <button type="button" className="dm-arr prev" onClick={() => nudge(-1)} aria-label="Scroll crafts left" tabIndex={edge.left ? 0 : -1} aria-hidden={!edge.left}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <div className="dm-row" ref={row}>
        {trades.map((t) => (
          <Link key={t.slug} href={`/demo/${t.slug}`} className={t.slug === current ? "on" : ""} aria-current={t.slug === current ? "page" : undefined}>{t.label}</Link>
        ))}
      </div>
      <button type="button" className="dm-arr next" onClick={() => nudge(1)} aria-label="Scroll crafts right" tabIndex={edge.right ? 0 : -1} aria-hidden={!edge.right}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
    </nav>
  );
}
