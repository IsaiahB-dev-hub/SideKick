import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every SideKick page shows live data (calendars, open times), so pages render on each request.
  cacheComponents: false,
};

export default nextConfig;
