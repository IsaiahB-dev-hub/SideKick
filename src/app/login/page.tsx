import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { signIn } from "@/lib/actions/auth";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <div className="app">
      <header className="top"><Logo /></header>
      <main className="pad">
        <h1>Welcome back</h1>
        <p className="mut">Sign in to see your calendar.</p>
        {error && <p className="err">That link didn&rsquo;t work or has expired. Sign in, or sign up again.</p>}
        <AuthForm action={signIn} submit="Sign in" next={next} />
        <p className="sm mt16"><Link href="/forgot">Forgot your password?</Link></p>
        <p className="mut sm mt24">New to SideKick? <Link href="/signup">Create your account</Link></p>
      </main>
    </div>
  );
}
