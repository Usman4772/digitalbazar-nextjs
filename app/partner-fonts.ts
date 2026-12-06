import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";

/** Partner portal type system: Bricolage (display) · Geist (UI) · Geist Mono (numbers, ids). */
export const partnerDisplay = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--pf-display",
  display: "swap",
  axes: ["wdth", "opsz"],
});

export const partnerUi = Geist({
  subsets: ["latin"],
  variable: "--pf-ui",
  display: "swap",
});

export const partnerMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--pf-mono",
  display: "swap",
});

export const partnerFontVars = `${partnerDisplay.variable} ${partnerUi.variable} ${partnerMono.variable}`;
