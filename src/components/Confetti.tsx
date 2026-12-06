"use client";

import { useEffect, useRef } from "react";

const COLORS = ["#ff5b3a", "#c93719", "#7db7ff", "#3ddc97", "#ffc94a", "#f4f1ec"];

type Bit = { x: number; y: number; vx: number; vy: number; r: number; spin: number; w: number; h: number; c: string; round: boolean };

/**
 * A short burst of brand-colored confetti over the whole screen. Fires on load and
 * again whenever `fire` changes. Does nothing for people who turned on Reduce Motion.
 */
export function Confetti({ fire = 0, pieces = 160 }: { fire?: number; pieces?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    // Two cannons from the bottom corners, aimed up and in.
    const bits: Bit[] = Array.from({ length: pieces }, (_, i) => {
      const left = i % 2 === 0;
      const angle = (left ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.7;
      const speed = 11 + Math.random() * 9;
      return {
        x: left ? -10 : W + 10,
        y: H * 0.85,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.35,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        c: COLORS[i % COLORS.length],
        round: Math.random() < 0.25,
      };
    });

    let frame = 0;
    let raf = 0;
    const tick = () => {
      frame++;
      ctx.clearRect(0, 0, W, H);
      let alive = 0;
      for (const b of bits) {
        b.vy += 0.32;
        b.vx *= 0.985;
        b.vy *= 0.985;
        b.x += b.vx + Math.sin((frame + b.w) / 12) * 0.6;
        b.y += b.vy;
        b.r += b.spin;
        if (b.y > H + 20) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = frame > 150 ? Math.max(0, 1 - (frame - 150) / 60) : 1;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.fillStyle = b.c;
        if (b.round) {
          ctx.beginPath();
          ctx.arc(0, 0, b.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.r)));
        }
        ctx.restore();
      }
      if (alive && frame < 210) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fire, pieces]);

  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
