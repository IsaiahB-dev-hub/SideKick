import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { signUp } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Create your account" };

export default function Signup() {
  return (
    <div className="app">
      <header className="top"><Logo /></header>
      <main className="pad">
        <h1>Let&rsquo;s get you booked up</h1>
        <p className="mut">Create your account, then set up your booking page in about two minutes.</p>
        <AuthForm action={signUp} submit="Create account" newPassword />
        <p className="mut sm mt24">Already have an account? <Link href="/login">Sign in</Link></p>
      </main>
    </div>
  );
}
