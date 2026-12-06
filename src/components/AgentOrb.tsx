"use client";

import { useEffect, useRef } from "react";

/** The glowing dot globe on the command center. Spins slowly; holds still for people who turn off motion. */
export function AgentOrb({ label }: { label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const N = 260;
    const pts = Array.from({ length: N }, (_, i) => {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * Math.PI * (3 - Math.sqrt(5));
      return [Math.cos(th) * r, y, Math.sin(th) * r] as const;
    });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const accent = getComputedStyle(c).getPropertyValue("--acc").trim() || "#ff5b3a";
    let raf = 0;
    let a = 0.6;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * 0.42;
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, R * 0.9);
      g.addColorStop(0, accent + "55");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const ca = Math.cos(a), sa = Math.sin(a), tilt = 0.35, ct = Math.cos(tilt), st = Math.sin(tilt);
      for (const [x, y, z] of pts) {
        const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
        const depth = (z2 + 1) / 2;
        ctx.globalAlpha = 0.15 + depth * 0.85;
        ctx.fillStyle = "#f4f1ec";
        ctx.beginPath();
        ctx.arc(w / 2 + x1 * R, h / 2 + y2 * R, 0.6 + depth * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!still) { a += 0.0035; raf = requestAnimationFrame(draw); }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="cc-orb">
      <canvas ref={ref} aria-hidden="true" />
      <p className="cc-cap"><i /> {label}</p>
    </div>
  );
}
