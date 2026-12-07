"use client";

import { useEffect } from "react";

const KEY = "sk-book-details";
const FIELDS = ["name", "phone", "email", "note"] as const;

/**
 * Keeps what a client typed on the details step (in this tab only, sessionStorage) so going back to change
 * the time or service doesn't wipe it. The text-me checkbox is never kept: consent is asked fresh each time.
 */
export function KeepDetails({ formId }: { formId: string }) {
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    let saved: Record<string, string> = {};
    try { saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") ?? {}; } catch { /* nothing saved */ }
    for (const f of FIELDS) {
      const el = form.elements.namedItem(f) as HTMLInputElement | HTMLTextAreaElement | null;
      if (el && !el.value && typeof saved[f] === "string") el.value = saved[f].slice(0, 500);
    }
    const save = () => {
      const v: Record<string, string> = {};
      for (const f of FIELDS) {
        const el = form.elements.namedItem(f) as HTMLInputElement | HTMLTextAreaElement | null;
        if (el?.value) v[f] = el.value;
      }
      try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage off */ }
    };
    form.addEventListener("input", save);
    return () => form.removeEventListener("input", save);
  }, [formId]);
  return null;
}
