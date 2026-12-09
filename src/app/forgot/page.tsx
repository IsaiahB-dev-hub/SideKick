import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { forgotPassword } from "@/lib/actions/auth";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;

export const metadata: Metadata = { title: "Reset your password" };

export default function Forgot() {
  return (
    <div className="app">
      <header className="top"><Logo /></header>
      <main className="pad">
        <h1>Forgot your password?</h1>
        <p className="mut">Enter the email you signed up with. We&rsquo;ll send a link to set a new password.</p>
        <AuthForm action={forgotPassword} submit="Send reset link" fields="email" />
        <p className="mut sm mt24"><Link href="/login">Back to sign in</Link></p>
      </main>
    </div>
  );
}
