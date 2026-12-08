import Link from "next/link";
import { SETUP_SERVICE, SETUP_TIMING } from "@/lib/setup-service";

/** What the done-for-you setup includes, folded away so it never gets in the way. */
export function SetupIncludes({ open = false, summary = "What’s included" }: { open?: boolean; summary?: string }) {
  return (
    <details className="setup-more" open={open}>
      <summary>{summary}</summary>
      <ul className="feat">
        {SETUP_SERVICE.includes.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <p className="sm mut" style={{ margin: "6px 0 0" }}>
        {SETUP_TIMING} {SETUP_SERVICE.manychatNote} One-time payment, not a subscription. Full refund if you ask before we start.{" "}
        <Link href="/terms#setup">Terms</Link>
      </p>
    </details>
  );
}
