import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { setNewPassword } from "@/lib/actions/auth";
import { getSession } from "@/lib/data";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPassword() {
  const { user } = await getSession();
  return (
    <div className="app">
      <header className="top"><Logo /></header>
      <main className="pad">
        <h1>Set a new password</h1>
        {user ? (
          <>
            <p className="mut">Pick a new password for {user.email}.</p>
            <AuthForm action={setNewPassword} submit="Save password" fields="password" newPassword />
          </>
        ) : (
          <p className="err">That reset link has expired or was already used. <Link href="/forgot">Send a new one</Link>.</p>
        )}
      </main>
    </div>
  );
}
