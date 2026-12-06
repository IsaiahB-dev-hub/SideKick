// Sends visitors on the old *.vercel.app address to the real domain (NEXT_PUBLIC_SITE_URL),
// keeping the same page and query. Only for the live (production) site, only for normal pages:
// /api/* is never redirected because Stripe webhooks and ManyChat don't follow redirects.

export function canonicalRedirect(opts: {
  host: string | null;
  pathname: string;
  search: string;
  siteUrl: string | undefined;
  vercelEnv: string | undefined;
}): string | null {
  const { host, pathname, search, siteUrl, vercelEnv } = opts;
  if (vercelEnv !== "production" || !host || !siteUrl) return null;
  if (pathname.startsWith("/api/") || pathname === "/api") return null;
  let target: URL;
  try {
    target = new URL(siteUrl);
  } catch {
    return null;
  }
  const reqHost = host.toLowerCase().split(":")[0];
  if (!reqHost.endsWith(".vercel.app") || reqHost === target.host.toLowerCase()) return null;
  return `${target.origin}${pathname}${search}`;
}
