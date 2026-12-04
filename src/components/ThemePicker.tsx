"use client";

import { useEffect, useState } from "react";
import { THEME_KEY, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { id: ThemeChoice; label: string }[] = [
  { id: "system", label: "Match phone" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export function ThemePicker() {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading a browser-only value after mount
      if (saved === "light" || saved === "dark") setChoice(saved);
    } catch {}
  }, []);

  function pick(next: ThemeChoice) {
    setChoice(next);
    try {
      if (next === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch {}
    if (next === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", next);
  }

  return (
    <div className="seg" role="radiogroup" aria-label="Appearance" style={{ display: "inline-flex" }}>
      {OPTIONS.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} className={choice === o.id ? "on" : ""} onClick={() => pick(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
