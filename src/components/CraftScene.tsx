"use client";

import { useEffect, useRef } from "react";

/**
 * Homepage scroll scene: the tools of every craft (shears, clippers, polish, lash tools, comb)
 * tumble in and settle around one headline. Short scroll, drawn in SVG, no libraries.
 * Reduced motion: shows the settled scene with no movement.
 */

type Pose = { x: number; y: number; r: number; ry: number; s: number };
type Tool = { id: string; w: number; front: boolean; land: [Pose, Pose]; port: [Pose, Pose] };

// [start, end] poses on a 1200×760 stage (landscape) and a 600×1000 stage (portrait), centred on 0,0.
const TOOLS: Tool[] = [
  { id: "shears", w: 150, front: true,
    land: [{ x: -820, y: -560, r: -95, ry: 70, s: 1.35 }, { x: -500, y: -95, r: -24, ry: 0, s: 1 }],
    port: [{ x: -520, y: -760, r: -95, ry: 70, s: 1.3 }, { x: -205, y: -330, r: -26, ry: 0, s: 1 }] },
  { id: "clipper", w: 118, front: true,
    land: [{ x: 860, y: 560, r: 80, ry: -60, s: 1.35 }, { x: 445, y: 70, r: 16, ry: 0, s: 1 }],
    port: [{ x: 520, y: 760, r: 80, ry: -60, s: 1.3 }, { x: 205, y: 340, r: 18, ry: 0, s: 1 }] },
  { id: "polish", w: 128, front: true,
    land: [{ x: -620, y: 720, r: -60, ry: 50, s: 1.3 }, { x: -270, y: 245, r: -10, ry: 0, s: 1 }],
    port: [{ x: -420, y: 900, r: -60, ry: 50, s: 1.3 }, { x: -185, y: 360, r: -12, ry: 0, s: 1 }] },
  { id: "tweezers", w: 58, front: false,
    land: [{ x: 640, y: -720, r: 140, ry: 60, s: 1.2 }, { x: 330, y: -300, r: 40, ry: 0, s: 1 }],
    port: [{ x: 420, y: -900, r: 140, ry: 60, s: 1.2 }, { x: 225, y: -300, r: 30, ry: 0, s: 1 }] },
  { id: "spoolie", w: 44, front: false,
    land: [{ x: 960, y: -160, r: -120, ry: -60, s: 1.2 }, { x: 545, y: -175, r: -20, ry: 0, s: 1 }],
    port: [{ x: 620, y: 80, r: -160, ry: -60, s: 1.2 }, { x: -10, y: 478, r: -90, ry: 0, s: 0.8 }] },
  { id: "comb", w: 360, front: false,
    land: [{ x: -200, y: -820, r: 40, ry: 70, s: 1.3 }, { x: -110, y: -285, r: -5, ry: 0, s: 1 }],
    port: [{ x: -100, y: -1000, r: 40, ry: 70, s: 1.3 }, { x: 40, y: -430, r: 7, ry: 0, s: 0.82 }] },
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function CraftScene() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stage = el.querySelector<HTMLElement>(".cs-stage")!;
    const head = el.querySelector<HTMLElement>(".cs-copy h2")!;
    const sub = el.querySelector<HTMLElement>(".cs-copy p")!;
    const tools = TOOLS.map((t) => el.querySelector<HTMLElement>(`[data-tool="${t.id}"]`)!);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Measured once (and on resize), never inside the scroll frame, so scrolling never forces layout.
    let top = 0, run = 1, k = 1, portrait = false;
    const measure = () => {
      top = el.getBoundingClientRect().top + window.scrollY;
      run = Math.max(1, el.offsetHeight - window.innerHeight);
      const sw = stage.clientWidth, sh = stage.clientHeight;
      portrait = sw / sh < 0.9;
      k = portrait ? Math.min(sw / 600, sh / 1000) : Math.min(sw / 1200, sh / 760);
    };
    let raf = 0;
    let last = "";
    const frame = () => {
      raf = 0;
      const p = still ? 1 : clamp((window.scrollY - top) / run);
      // Only touch the DOM when the picture actually changes (3 decimals of progress).
      const key = `${p.toFixed(3)}|${k}|${portrait}`;
      if (key === last) return;
      last = key;
      head.style.opacity = String(Math.min(1, 0.08 + p * 1.8));
      head.style.transform = `scale(${(0.92 + Math.min(p, 0.5) * 0.16).toFixed(4)})`;
      const q = clamp((p - 0.55) * 4);
      sub.style.opacity = String(q);
      sub.style.transform = `translateY(${((1 - q) * 14).toFixed(1)}px)`;
      TOOLS.forEach((t, i) => {
        const [a, b] = portrait ? t.port : t.land;
        const e = ease(clamp((p - i * 0.035) / 0.62));
        const x = mix(a.x, b.x, e) * k, y = mix(a.y, b.y, e) * k;
        const s = mix(a.s, b.s, e) * k;
        // Transform + opacity only: both run on the GPU compositor without repainting the art.
        tools[i].style.transform =
          `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotateY(${mix(a.ry, b.ry, e).toFixed(1)}deg) rotate(${mix(a.r, b.r, e).toFixed(1)}deg) scale(${s.toFixed(3)})`;
        tools[i].style.opacity = String(clamp(e * 2.2));
      });
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const onResize = () => { measure(); kick(); };
    let listening = false;
    const io = new IntersectionObserver(([en]) => {
      // Only listen to scroll while the scene is near the screen; the idle float is a CSS animation.
      el.classList.toggle("cs-on", en.isIntersecting);
      if (en.isIntersecting && !listening) { window.addEventListener("scroll", kick, { passive: true }); listening = true; measure(); kick(); }
      if (!en.isIntersecting && listening) { window.removeEventListener("scroll", kick); listening = false; }
    }, { rootMargin: "200px 0px" });
    io.observe(el);
    window.addEventListener("resize", onResize);
    measure();
    kick();
    return () => {
      io.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", kick);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section className="cs" ref={ref} aria-label="Made for every craft">
      <div className="cs-stick">
        <div className="cs-stage">
          {TOOLS.map((t, i) => (
            <div key={t.id} data-tool={t.id} className={`cs-tool${t.front ? " front" : ""}`} style={{ width: t.w, animationDelay: `${-i * 1.1}s` }} aria-hidden="true">
              <ToolArt id={t.id} />
            </div>
          ))}
          <div className="cs-copy">
            <h2>Every craft.<br /><em>One calendar.</em></h2>
            <p>Barbers, stylists, nail techs and lash artists. Booked, paid and reminded in one place.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ToolArt({ id }: { id: string }) {
  switch (id) {
    case "shears":
      return (
        <svg viewBox="0 0 140 440">
          <defs>
            <linearGradient id="csSteel" x1="0" x2="1">
              <stop offset="0" stopColor="#6d737c" /><stop offset=".35" stopColor="#f5f6f8" /><stop offset=".55" stopColor="#b9bec6" /><stop offset=".8" stopColor="#eceef1" /><stop offset="1" stopColor="#7d838c" />
            </linearGradient>
            <linearGradient id="csGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8a6a3a" /><stop offset=".3" stopColor="#f3dcae" /><stop offset=".55" stopColor="#b8925a" /><stop offset=".8" stopColor="#f0d7a4" /><stop offset="1" stopColor="#7a5a2e" />
            </linearGradient>
          </defs>
          <path d="M77 252 L84 34 Q83 6 75 12 L62 246 Z" fill="url(#csSteel)" opacity=".92" />
          <path d="M80 256 L108 318" stroke="url(#csSteel)" strokeWidth="11" strokeLinecap="round" />
          <circle cx="104" cy="360" r="27" fill="none" stroke="url(#csGold)" strokeWidth="9" />
          <path d="M128 372 q16 12 6 32" fill="none" stroke="url(#csGold)" strokeWidth="7" strokeLinecap="round" />
          <path d="M63 252 L56 34 Q57 6 65 12 L78 246 Z" fill="url(#csSteel)" />
          <path d="M60 252 L38 322" stroke="url(#csSteel)" strokeWidth="11" strokeLinecap="round" />
          <circle cx="36" cy="362" r="29" fill="none" stroke="url(#csGold)" strokeWidth="9" />
          <circle cx="70" cy="250" r="9" fill="url(#csGold)" stroke="#5b4422" strokeWidth="1.5" />
          <path d="M65 250h10" stroke="#5b4422" strokeWidth="2" strokeLinecap="round" />
          <path d="M61 40 L66 230" stroke="#fff" strokeWidth="1.4" opacity=".7" />
        </svg>
      );
    case "clipper":
      return (
        <svg viewBox="0 0 150 390">
          <defs>
            <linearGradient id="csBody" x1="0" x2="1">
              <stop offset="0" stopColor="#4a4a52" /><stop offset=".18" stopColor="#1a1a1e" /><stop offset=".55" stopColor="#0f0f12" /><stop offset=".86" stopColor="#3c3c44" /><stop offset="1" stopColor="#141417" />
            </linearGradient>
            <linearGradient id="csChrome" x1="0" x2="1">
              <stop offset="0" stopColor="#8b9098" /><stop offset=".3" stopColor="#ffffff" /><stop offset=".6" stopColor="#a9aeb6" /><stop offset="1" stopColor="#e9ebee" />
            </linearGradient>
            <linearGradient id="csGold2" x1="0" x2="1">
              <stop offset="0" stopColor="#7a5a2e" /><stop offset=".4" stopColor="#f3dcae" /><stop offset=".7" stopColor="#b8925a" /><stop offset="1" stopColor="#8a6a3a" />
            </linearGradient>
          </defs>
          <g fill="url(#csChrome)">
            {Array.from({ length: 15 }, (_, i) => <rect key={i} x={22 + i * 7.3} y="2" width="4.2" height="16" rx="2" />)}
          </g>
          <rect x="18" y="12" width="114" height="30" rx="6" fill="url(#csChrome)" />
          <rect x="18" y="34" width="114" height="8" fill="#000" opacity=".18" />
          <path d="M14 50 Q75 38 136 50 L127 352 Q75 382 23 352 Z" fill="url(#csBody)" />
          <rect x="38" y="66" width="7" height="260" rx="3.5" fill="#fff" opacity=".13" />
          <rect x="60" y="140" width="30" height="58" rx="15" fill="#08080a" stroke="#3a3a42" strokeWidth="2" />
          <rect x="66" y="148" width="18" height="22" rx="9" fill="url(#csGold2)" />
          <path d="M24 300 Q75 314 126 300 L125 312 Q75 326 25 312 Z" fill="url(#csGold2)" />
          <circle cx="75" cy="360" r="4" fill="#3ddc97" opacity=".85" />
        </svg>
      );
    case "polish":
      return (
        <svg viewBox="0 0 160 270">
          <defs>
            <linearGradient id="csCap" x1="0" x2="1">
              <stop offset="0" stopColor="#3a3a40" /><stop offset=".22" stopColor="#0c0c0e" /><stop offset=".6" stopColor="#151518" /><stop offset=".82" stopColor="#56565e" /><stop offset="1" stopColor="#111" />
            </linearGradient>
            <linearGradient id="csLac" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#e2563a" /><stop offset=".5" stopColor="#b8442c" /><stop offset="1" stopColor="#5e1b0f" />
            </linearGradient>
            <linearGradient id="csGlass" x1="0" x2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".2" stopColor="#fff" stopOpacity=".05" /><stop offset=".8" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".3" />
            </linearGradient>
          </defs>
          <rect x="50" y="0" width="60" height="104" rx="12" fill="url(#csCap)" />
          <rect x="60" y="10" width="6" height="84" rx="3" fill="#fff" opacity=".22" />
          <rect x="56" y="100" width="48" height="12" rx="3" fill="#d9d3cc" opacity=".9" />
          <rect x="12" y="108" width="136" height="156" rx="30" fill="url(#csLac)" />
          <rect x="12" y="108" width="136" height="156" rx="30" fill="url(#csGlass)" stroke="#fff" strokeOpacity=".45" strokeWidth="3" />
          <path d="M30 132 Q26 190 34 236" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".45" fill="none" />
          <rect x="22" y="236" width="116" height="20" rx="10" fill="#fff" opacity=".12" />
        </svg>
      );
    case "tweezers":
      return (
        <svg viewBox="0 0 70 430">
          <defs>
            <linearGradient id="csRose" x1="0" x2="1">
              <stop offset="0" stopColor="#9a6650" /><stop offset=".35" stopColor="#fbd9c8" /><stop offset=".6" stopColor="#c98f76" /><stop offset="1" stopColor="#f2c7b2" />
            </linearGradient>
          </defs>
          <path d="M35 12 Q16 150 20 330 Q22 392 40 420" fill="none" stroke="url(#csRose)" strokeWidth="9" strokeLinecap="round" />
          <path d="M35 12 Q54 150 50 330 Q48 380 43 418" fill="none" stroke="url(#csRose)" strokeWidth="9" strokeLinecap="round" />
          <circle cx="35" cy="14" r="8" fill="url(#csRose)" />
          <path d="M24 120 Q23 200 25 280" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
        </svg>
      );
    case "spoolie":
      return (
        <svg viewBox="0 0 60 430">
          <defs>
            <linearGradient id="csWand" x1="0" x2="1">
              <stop offset="0" stopColor="#2b2420" /><stop offset=".35" stopColor="#6a5a50" /><stop offset=".6" stopColor="#1d1916" /><stop offset="1" stopColor="#3a302a" />
            </linearGradient>
          </defs>
          <g style={{ stroke: "var(--bristle)" }} strokeWidth="2.2" strokeLinecap="round">
            {Array.from({ length: 30 }, (_, i) => {
              const y = 14 + i * 4.6, w = 13 - Math.abs(i - 15) * 0.25;
              return <line key={i} x1={30 - w} y1={y + (i % 2 ? 2 : -2)} x2={30 + w} y2={y + (i % 2 ? -2 : 2)} />;
            })}
          </g>
          <line x1="30" y1="8" x2="30" y2="160" stroke="#9aa0a8" strokeWidth="2.5" />
          <rect x="23" y="156" width="14" height="30" rx="3" fill="url(#csGold)" />
          <rect x="22" y="184" width="16" height="240" rx="8" fill="url(#csWand)" />
          <rect x="26" y="194" width="3" height="214" rx="1.5" fill="#fff" opacity=".2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 420 84">
          <defs>
            <linearGradient id="csComb" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: "var(--combA)" }} /><stop offset=".3" style={{ stopColor: "var(--combB)" }} /><stop offset="1" style={{ stopColor: "var(--combC)" }} />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="416" height="24" rx="8" fill="url(#csComb)" />
          <g fill="url(#csComb)">
            {Array.from({ length: 33 }, (_, i) => <rect key={`f${i}`} x={10 + i * 6.1} y="20" width="3.2" height="56" rx="1.6" />)}
            {Array.from({ length: 18 }, (_, i) => <rect key={`w${i}`} x={216 + i * 11} y="20" width="5.6" height="60" rx="2.8" />)}
          </g>
          <rect x="10" y="7" width="398" height="3" rx="1.5" fill="#fff" opacity=".18" />
        </svg>
      );
  }
}
