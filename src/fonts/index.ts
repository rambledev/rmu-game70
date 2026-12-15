import { Anuphan } from "next/font/google";

/** Anuphan (Cadson Demak, SIL OFL) — the single typeface for the whole system; self-hosted by next/font at build time. */
export const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-anuphan",
  display: "swap",
});
