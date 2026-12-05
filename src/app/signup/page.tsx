import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { signUp } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Create your account" };

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const joining = typeof next === "string" && next.startsWith("/join/");
  return (
    <div className="app">
      <header className="top"><Logo /></header>
      <main className="pad">
        <h1>Let&rsquo;s get you booked up</h1>
        <p className="mut">{joining ? "Create your account, then you'll join your shop." : "Create your account, then set up your booking page in about two minutes."}</p>
        <AuthForm action={signUp} submit="Create account" newPassword next={joining ? next : undefined} />
        <p className="mut sm mt16">By creating an account, you agree to our <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
        <p className="mut sm mt24">Already have an account? <Link href={joining ? `/login?next=${encodeURIComponent(next!)}` : "/login"}>Sign in</Link></p>
      </main>
    </div>
  );
}
