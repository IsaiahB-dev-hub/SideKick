import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Fraunces, Instrument_Serif, Inter } from "next/font/google";
import "./globals.css";
import { THEME_SCRIPT } from "@/lib/theme";
import { siteUrl } from "@/lib/env";
import { Suspense } from "react";
import { NavMemory } from "@/components/NavMemory";
import { NativeBridge } from "@/components/NativeBridge";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// Big Shoulders stays for the /admin command center only. The app and site use the two serif headline fonts below.
const display = Big_Shoulders({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-display" });
// Light theme (Linen) headlines.
const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-fraunces" });
// Dark theme (After Hours) headlines.
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "SideKick: Booking made easy. Keep every dollar.", template: "%s · SideKick" },
  description: "Online booking, deposits and client notes for appointment-based businesses. One flat monthly price. We never take a percentage of your bookings.",
  applicationName: "SideKick",
  appleWebApp: { capable: true, title: "SideKick", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0b0a" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable} ${fraunces.variable} ${instrument.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <Suspense fallback={null}><NavMemory /></Suspense>
        <Suspense fallback={null}><NativeBridge /></Suspense>
      </body>
    </html>
  );
}
