import type { Metadata } from "next";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "One quick update" };

/** Shown to a signed-in pro when the app is newer than the database (the newest SQL file hasn't been run). */
export default function UpdateNeeded() {
  return (
    <div className="app">
      <header className="top"><Logo /></header>
      <main className="pad">
        <h1>One quick update</h1>
        <p className="mut">SideKick just got new features, and the database needs a one-time update before your calendar opens again. Your bookings and clients are safe.</p>
        <div className="card mt16">
          <b>For the shop owner</b>
          <ol className="sm" style={{ paddingLeft: 20 }}>
            <li>Open Supabase, then <b>SQL Editor</b>, then <b>New query</b>.</li>
            <li>Paste the newest file from <code>supabase/migrations</code> and click <b>Run</b>.</li>
            <li>Come back and refresh this page.</li>
          </ol>
        </div>
      </main>
    </div>
  );
}
