import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { blankSetup } from "@/lib/setup-initial";
import { SetupWizard } from "@/components/SetupWizard";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Set up" };

export default async function Onboarding() {
  const { user, business } = await getSession();
  if (!user) redirect("/login?next=/onboarding");
  if (business?.onboarded_at) redirect("/app");
  return (
    <div className="app">
      <header className="top"><Logo href="/onboarding" /></header>
      <SetupWizard initial={blankSetup()} siteHost={new URL(siteUrl()).host} />
    </div>
  );
}
