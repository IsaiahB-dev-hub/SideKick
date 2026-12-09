import Link from "next/link";
import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { PrivacyRequestForm } from "@/components/PrivacyRequestForm";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { LIGHT_VIEWPORT } from "@/lib/theme";

export const viewport = LIGHT_VIEWPORT;

export const metadata: Metadata = { title: "Privacy request" };

export default async function PrivacyRequest({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind } = await searchParams;
  let email = "";
  if (isSupabaseConfigured) {
    const { data } = await (await createClient()).auth.getUser();
    email = data.user?.email ?? "";
  }
  return (
    <LegalPage title="Privacy request">
      <p>
        Ask us to delete your information, send you a copy, fix something, close your account, or stop emails or texts.
        This works whether you have a SideKick account or just booked with someone who uses SideKick. You don&rsquo;t need to sign in.
      </p>
      <p className="sm mut">
        If you booked with a Pro, they control their client list. We&rsquo;ll handle your request with them. You can also ask the Pro
        directly. More in our <Link href="/privacy">Privacy Policy</Link>.
      </p>
      <div className="card mt16">
        <PrivacyRequestForm email={email} kind={kind} />
      </div>
    </LegalPage>
  );
}
