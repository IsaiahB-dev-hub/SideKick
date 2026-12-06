"use client";

import Link from "next/link";
import { useState } from "react";
import type { Agent } from "@/lib/command-center";

// An isometric office: the floor runs 0..10 on both axes, and iso() turns a spot on it into screen points.
const W = 17, H = 9.8, Z = 18, OX = 180, OY = 34;
const iso = (x: number, y: number, z = 0) => [OX + (x - y) * W, OY + (x + y) * H - z * Z] as const;
const pts = (list: (readonly [number, number])[]) => list.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");

function Box({ x, y, w, d, h, top, left, right }: { x: number; y: number; w: number; d: number; h: number; top: string; left: string; right: string }) {
  return (
    <g>
      <polygon points={pts([iso(x, y + d, 0), iso(x + w, y + d, 0), iso(x + w, y + d, h), iso(x, y + d, h)])} fill={left} />
      <polygon points={pts([iso(x + w, y, 0), iso(x + w, y + d, 0), iso(x + w, y + d, h), iso(x + w, y, h)])} fill={right} />
      <polygon points={pts([iso(x, y, h), iso(x + w, y, h), iso(x + w, y + d, h), iso(x, y + d, h)])} fill={top} />
    </g>
  );
}

function Plant({ x, y }: { x: number; y: number }) {
  const [px, py] = iso(x, y, 0);
  return (
    <g>
      <rect x={px - 4} y={py - 8} width="8" height="8" rx="1.5" fill="#3a3a44" />
      <circle cx={px} cy={py - 14} r="7" fill="#2f9e6a" />
      <circle cx={px - 4} cy={py - 18} r="5" fill="#3ddc97" />
    </g>
  );
}

const DESKS: Record<Agent["id"], [number, number]> = {
  sales: [1.2, 1.6],
  support: [4.4, 1.6],
  finance: [7.4, 1.6],
  marketing: [1.2, 5.6],
  ops: [4.4, 5.6],
};

/** The Studio tab: your agents at their desks. Tap one to read its report. */
export function AgentStudio({ agents }: { agents: Agent[] }) {
  const [pick, setPick] = useState<Agent["id"]>(agents.find((a) => a.mood === "needs")?.id ?? agents[0].id);
  const chosen = agents.find((a) => a.id === pick) ?? agents[0];
  // Back to front, so nearer things cover farther ones.
  const order = [...agents].sort((a, b) => DESKS[a.id][0] + DESKS[a.id][1] - (DESKS[b.id][0] + DESKS[b.id][1]));
  return (
    <>
      <div className="cc-studio">
        <svg viewBox="12 0 336 236" role="group" aria-label="Your agents at their desks">
          {/* floor and walls */}
          <polygon points={pts([iso(0, 0), iso(10, 0), iso(10, 10), iso(0, 10)])} className="st-floor" />
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i} className="st-grid">
              <line x1={iso(i + 1, 0)[0]} y1={iso(i + 1, 0)[1]} x2={iso(i + 1, 10)[0]} y2={iso(i + 1, 10)[1]} />
              <line x1={iso(0, i + 1)[0]} y1={iso(0, i + 1)[1]} x2={iso(10, i + 1)[0]} y2={iso(10, i + 1)[1]} />
            </g>
          ))}
          <polygon points={pts([iso(0, 0), iso(10, 0), iso(10, 0, 2.4), iso(0, 0, 2.4)])} className="st-wall r" />
          <polygon points={pts([iso(0, 0), iso(0, 10), iso(0, 10, 2.4), iso(0, 0, 2.4)])} className="st-wall l" />
          <polygon points={pts([iso(0.6, 0, 1.1), iso(9.4, 0, 1.1), iso(9.4, 0, 2.0), iso(0.6, 0, 2.0)])} className="st-window" />
          <polygon points={pts([iso(0, 0.6, 1.1), iso(0, 9.4, 1.1), iso(0, 9.4, 2.0), iso(0, 0.6, 2.0)])} className="st-window" />
          <Plant x={0.5} y={0.5} />
          <Plant x={9.4} y={0.6} />
          <Plant x={0.6} y={9.4} />
          {/* the big board: that's you */}
          <Box x={7.2} y={5.4} w={2.2} d={2.2} h={0.5} top="#2b2b33" left="#17171b" right="#202026" />
          <Box x={7.5} y={5.7} w={1.6} d={0.25} h={1.8} top="#3a3a44" left="var(--acc)" right="#4a1a10" />
          {(() => {
            const [bx, by] = iso(8.4, 6.6, 2.6);
            return (
              <g className="st-pill you">
                <rect x={bx - 22} y={by - 10} width="44" height="16" rx="8" />
                <text x={bx} y={by + 1.5}>You</text>
              </g>
            );
          })()}
          {order.map((a) => {
            const [dx, dy] = DESKS[a.id];
            const [cx, cy] = iso(dx + 1, dy - 0.35, 0);
            const [lx, ly] = iso(dx + 1, dy - 0.35, 2.6);
            const on = a.id === pick;
            return (
              <g key={a.id} className={`st-agent a-${a.id} m-${a.mood}${on ? " on" : ""}`} onClick={() => setPick(a.id)} role="button" tabIndex={0} aria-label={`${a.name}, ${a.role}: ${a.headline}`} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setPick(a.id)}>
                {on && <ellipse cx={cx} cy={cy + 8} rx="30" ry="15" className="st-halo" />}
                <g className="st-body">
                  <rect x={cx - 7} y={cy - 26} width="14" height="20" rx="6" className="st-torso" />
                  <circle cx={cx} cy={cy - 32} r="6.5" className="st-head" />
                  <rect x={cx - 4.5} y={cy - 34} width="9" height="3.5" rx="1.7" className="st-visor" />
                </g>
                <Box x={dx} y={dy} w={2} d={1.1} h={0.85} top="#e9e4dc" left="#a9a39a" right="#c9c3b9" />
                <Box x={dx + 0.55} y={dy + 0.25} w={0.9} d={0.12} h={1.45} top="#2b2b33" left="#17171b" right="#0e0e10" />
                <g className="st-pill">
                  <rect x={lx - 26} y={ly - 10} width="52" height="16" rx="8" />
                  <text x={lx} y={ly + 1.5}>{a.role}</text>
                </g>
                {a.mood === "needs" && (
                  <g className="st-alert">
                    <circle cx={lx + 26} cy={ly - 10} r="6" />
                    <text x={lx + 26} y={ly - 7}>!</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <article className={`cc-report a-${chosen.id}`} aria-live="polite">
        <div className="cc-report-top">
          <span className="cc-tag">{chosen.role}</span>
          <b>{chosen.name}</b>
          <span className="sp" />
          <span className={`cc-mood m-${chosen.mood}`}>{chosen.mood === "good" ? "All good" : chosen.mood === "busy" ? "On it" : "Needs you"}</span>
        </div>
        <p className="cc-say">{chosen.headline}</p>
        <ul className="cc-lines">
          {chosen.lines.map((l) => <li key={l}>{l}</li>)}
        </ul>
        {chosen.todos.length > 0 && (
          <ul className="cc-lines todo">
            {chosen.todos.map((t) => <li key={t}>{t}</li>)}
          </ul>
        )}
        {chosen.action && (chosen.action.href.startsWith("#") || chosen.action.href.startsWith("?")
          ? <a className="cc-act" href={chosen.action.href}>{chosen.action.label} →</a>
          : <Link className="cc-act" href={chosen.action.href}>{chosen.action.label} →</Link>)}
      </article>
    </>
  );
}
