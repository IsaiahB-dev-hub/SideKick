import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SideKick",
    short_name: "SideKick",
    description: "Booking made easy. Keep every dollar.",
    start_url: "/app",
    display: "standalone",
    background_color: "#0d0b0a",
    theme_color: "#0d0b0a",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
