import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { signUp } from "@/lib/actions/auth";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;

export const metadata: Metadata = { title: "Create your account" };

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const joining = typeof next === "string" && next.startsWith("/join/");
  return (
    <div className="app">
      <header className="top"><Logo /></header>
      <main className="pad">
        <h1>Let&rsquo;s get you booked up</h1>
        <p className="mut">{joining ? "Create your account, then you'll join your team." : "Create your account, then set up your booking page in about two minutes."}</p>
        <AuthForm
          action={signUp}
          submit="Create account"
          newPassword
          next={joining ? next : undefined}
          agree={<>I&rsquo;m 18 or older and I agree to the <Link href="/terms" target="_blank">Terms of Service</Link> and <Link href="/privacy" target="_blank">Privacy Policy</Link>.</>}
        />
        <p className="mut sm mt24">Already have an account? <Link href={joining ? `/login?next=${encodeURIComponent(next!)}` : "/login"}>Sign in</Link></p>
      </main>
    </div>
  );
}
