import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { canonicalRedirect } from "@/lib/canonical-host";

// Pages that need the signed-in session refreshed.
const SESSION_PATHS = [/^\/app(\/|$)/, /^\/admin(\/|$)/, /^\/onboarding(\/|$)/, /^\/welcome$/, /^\/login$/, /^\/signup$/, /^\/auth(\/|$)/, /^\/join(\/|$)/, /^\/reset-password$/];

export async function proxy(request: NextRequest) {
  const to = canonicalRedirect({
    host: request.headers.get("host"),
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    vercelEnv: process.env.VERCEL_ENV,
  });
  if (to) return NextResponse.redirect(to, 308);
  if (SESSION_PATHS.some((re) => re.test(request.nextUrl.pathname))) return updateSession(request);
  return NextResponse.next();
}

export const config = {
  // Every page except API routes, Next internals and files like icons.
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
