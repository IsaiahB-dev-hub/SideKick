import Link from "next/link";
import type { Metadata } from "next";
import { getSession } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { acceptInviteAction } from "@/lib/actions/team";
import { SubmitButton } from "@/components/SubmitButton";
import { Logo } from "@/components/Logo";
import { firstName } from "@/lib/text";

export const metadata: Metadata = { title: "Join your shop" };

/** Where a barber lands from the join link their shop owner sent. */
export default async function Join({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ err?: string }> }) {
  const { token } = await params;
  const { err } = await searchParams;
  const shell = (body: React.ReactNode) => (
    <div className="app">
      <header className="top"><Logo /></header>
      <main className="pad">{body}</main>
    </div>
  );
  const invite =
    isSupabaseConfigured && /^[a-f0-9]{48}$/.test(token)
      ? (await createAdminClient().from("staff").select("name, active, businesses(business_name)").eq("invite_token", token).maybeSingle()).data
      : null;
  if (!invite || !invite.active) {
    return shell(
      <>
        <h1>This link doesn&rsquo;t work anymore</h1>
        <p className="mut">Ask your shop owner to send you a new join link from SideKick (Setup, then Team).</p>
        <p className="mut sm mt24">Already joined? <Link href="/login">Sign in</Link></p>
      </>,
    );
  }
  const shop = (invite.businesses as unknown as { business_name: string } | null)?.business_name ?? "your shop";
  const { user, business, me } = await getSession();
  const next = `/join/${token}`;
  return shell(
    <>
      <h1>Join {shop}</h1>
      <p className="mut">Hi {firstName(invite.name)}. You&rsquo;re invited to take bookings at {shop} with SideKick. You get your own calendar, services, hours, photos and booking link.</p>
      {err === "taken" || (user && (me || business)) ? (
        <p className="err" role="alert">
          This account already has its own SideKick {me && me.role === "barber" ? "shop team" : "shop"}. Sign out and create a new account with a different email to join {shop}.
        </p>
      ) : err ? (
        <p className="err" role="alert">That didn&rsquo;t work. Try again, or ask for a new link.</p>
      ) : null}
      {user ? (
        !(me || business) && (
          <form action={acceptInviteAction} className="mt16">
            <input type="hidden" name="token" value={token} />
            <p className="sm mut">Signed in as {user.email}.</p>
            <SubmitButton pending="Joining…">Join {shop}</SubmitButton>
          </form>
        )
      ) : (
        <div className="acts mt16">
          <Link className="btn block" href={`/signup?next=${encodeURIComponent(next)}`}>Create my account</Link>
          <Link className="btn ghost block" href={`/login?next=${encodeURIComponent(next)}`}>I already have an account</Link>
        </div>
      )}
    </>,
  );
}
