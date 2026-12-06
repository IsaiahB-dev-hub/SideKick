import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Inter } from "next/font/google";
import "./globals.css";
import { THEME_SCRIPT } from "@/lib/theme";
import { siteUrl } from "@/lib/env";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const display = Big_Shoulders({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-display" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "SideKick: Booking made easy. Keep every dollar.", template: "%s · SideKick" },
  description: "Online booking for barbers, stylists, nail techs, lash artists and every beauty pro. Flat monthly price. We never take a percentage.",
  applicationName: "SideKick",
  appleWebApp: { capable: true, title: "SideKick", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f2ec" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e10" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
