"use client";

import { useFormStatus } from "react-dom";

/** Submit button that shows it's working, so a slow server step doesn't look like a dead tap. */
export function SubmitButton({ children, pending, className = "btn sm mt8" }: { children: React.ReactNode; pending: string; className?: string }) {
  const { pending: busy } = useFormStatus();
  return (
    <button className={className} disabled={busy} aria-busy={busy}>
      {busy ? pending : children}
    </button>
  );
}
