"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copy link", share = true, small = false }: { text: string; label?: string; share?: boolean; small?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`btn ghost${small ? " sm" : ""}`}
      onClick={async () => {
        try {
          if (share && navigator.share && /Mobi/i.test(navigator.userAgent)) await navigator.share({ url: text });
          else await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {}
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}
