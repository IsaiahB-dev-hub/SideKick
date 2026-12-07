"use client";
import { useEffect, useRef } from "react";

/** Re-shows the numbers as soon as a pick changes, so there's no extra button to tap. Hides the fallback button. */
export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    form.classList.add("st-auto");
    const go = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.type === "date" && !t.value) return;
      form.requestSubmit();
    };
    form.addEventListener("change", go);
    return () => form.removeEventListener("change", go);
  }, []);
  return <span ref={ref} hidden />;
}
