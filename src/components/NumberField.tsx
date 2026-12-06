"use client";

import { useState, type CSSProperties } from "react";

type Props = {
  value: number;
  onValue: (n: number) => void;
  /** Allow cents (e.g. 12.50). Whole numbers only when false. */
  decimal?: boolean;
  min?: number;
  max?: number;
  /** Rounds to this step when the field loses focus (e.g. 15 for minutes). */
  roundTo?: number;
  /** Used when the field is left empty. Defaults to min, or 0. */
  emptyValue?: number;
  id?: string;
  "aria-label"?: string;
  placeholder?: string;
  style?: CSSProperties;
};

const fmt = (n: number) => (Number.isFinite(n) ? String(n) : "");

/**
 * A number box that behaves like a normal text box while typing: it can be
 * cleared, it does not keep a stuck leading 0, and it is only tidied up
 * (clamped / rounded) when you leave the field. The parent always receives a
 * real number.
 */
export function NumberField({ value, onValue, decimal = false, min, max, roundTo, emptyValue, id, placeholder, style, ...rest }: Props) {
  // What you're typing. null = not typing, so show the saved value (this also
  // follows outside changes, like a row removed above this one).
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? fmt(value);

  const clean = (raw: string) => {
    let t = raw.replace(",", ".").replace(decimal ? /[^0-9.]/g : /[^0-9]/g, "");
    if (decimal) {
      const [whole, ...frac] = t.split(".");
      t = frac.length ? `${whole}.${frac.join("").slice(0, 2)}` : whole;
    }
    // Drop leading zeros ("05" -> "5") but keep "0" and "0.5".
    return t.replace(/^0+(?=\d)/, "");
  };

  const finish = (t: string) => {
    let n = t === "" || t === "." ? (emptyValue ?? min ?? 0) : Number(t);
    if (!Number.isFinite(n)) n = emptyValue ?? min ?? 0;
    if (roundTo) n = Math.round(n / roundTo) * roundTo;
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);
    if (!decimal) n = Math.round(n);
    return n;
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={decimal ? "decimal" : "numeric"}
      autoComplete="off"
      placeholder={placeholder}
      style={style}
      aria-label={rest["aria-label"]}
      value={text}
      onFocus={(e) => {
        setDraft(fmt(value));
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const t = clean(e.target.value);
        setDraft(t);
        if (t !== "" && t !== ".") {
          const n = Number(t);
          if (Number.isFinite(n)) onValue(max !== undefined ? Math.min(max, n) : n);
        }
      }}
      onBlur={() => {
        const n = finish(text);
        setDraft(null);
        onValue(n);
      }}
    />
  );
}
