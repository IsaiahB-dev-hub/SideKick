import type { Agent, Mood } from "@/lib/command-center";

/** A little robot face for each helper on the command center. Pure SVG, no images. */
export function AgentAvatar({ id, mood, size = 56 }: { id: Agent["id"]; mood: Mood; size?: number }) {
  const mouth =
    mood === "good" ? <path d="M23 41 q9 7 18 0" /> : mood === "busy" ? <path d="M24 42 h16" /> : <ellipse cx="32" cy="42" rx="4" ry="3.2" />;
  const extra = {
    // Sales: headset with mic
    sales: (
      <g className="ax">
        <path d="M10 30 a22 22 0 0 1 44 0" fill="none" />
        <path d="M54 34 q2 12 -12 14" fill="none" />
        <circle cx="42" cy="48" r="2.4" className="af" />
      </g>
    ),
    // Support: round ears with a heart antenna
    support: (
      <g className="ax">
        <circle cx="8" cy="32" r="4" className="af" />
        <circle cx="56" cy="32" r="4" className="af" />
      </g>
    ),
    // Finance: coin antenna
    finance: (
      <g className="ax">
        <circle cx="32" cy="6" r="5" className="af" />
        <path d="M32 3.5 v5" />
      </g>
    ),
    // Marketing: megaphone ear
    marketing: (
      <g className="ax">
        <path d="M54 26 l8 -5 v18 l-8 -5 z" className="af" />
      </g>
    ),
    // Ops: wrench horns
    ops: (
      <g className="ax">
        <path d="M14 14 l-6 -6 M50 14 l6 -6" />
        <circle cx="7" cy="7" r="3" className="af" />
        <circle cx="57" cy="7" r="3" className="af" />
      </g>
    ),
  }[id];
  return (
    <svg className={`agent-face a-${id} m-${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {id !== "finance" && id !== "ops" && <line x1="32" y1="12" x2="32" y2="5" className="stem" />}
      {id !== "finance" && id !== "ops" && <circle cx="32" cy="5" r="3" className="beacon" />}
      {extra}
      <rect x="12" y="13" width="40" height="40" rx="13" className="head" />
      <rect x="17" y="21" width="30" height="15" rx="7" className="visor" />
      <g className="eyes">
        <circle cx="26" cy="28.5" r="3" />
        <circle cx="38" cy="28.5" r="3" />
      </g>
      <g className="mouth">{mouth}</g>
    </svg>
  );
}
