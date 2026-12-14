import { Archivo_Black, Cormorant_Garamond, Jost } from "next/font/google";

// Lettering choices for the Website page layout (free Google Fonts, served by Next from our own site).
const thin = Jost({ subsets: ["latin"], weight: ["300", "400"], variable: "--ws-thin", display: "swap" });
const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], variable: "--ws-serif", display: "swap" });
const bold = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--ws-bold", display: "swap" });

export const SITE_FONT_VARS = `${thin.variable} ${serif.variable} ${bold.variable}`;
