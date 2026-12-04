import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every SideKick page shows live data (calendars, open times), so pages render on each request.
  cacheComponents: false,
  // Photos are shrunk in the browser first; this leaves room for an unshrunk one under Vercel's 4.5 MB limit.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;
