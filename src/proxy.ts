import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/app/:path*", "/admin/:path*", "/onboarding/:path*", "/login", "/signup", "/auth/:path*", "/join/:path*", "/reset-password"],
};
