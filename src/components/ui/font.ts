import { Schibsted_Grotesk } from "next/font/google";

// Variable font (400 to 900 axis), so 400 to 800 is covered by one file per subset.
export const schibsted = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  variable: "--font-schibsted",
  display: "swap",
});
