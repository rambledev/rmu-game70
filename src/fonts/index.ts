import localFont from "next/font/local";

/** TH Niramit AS (SIPA font license, see LICENSE-SIPA.txt) — the single typeface for the whole system. */
export const niramit = localFont({
  src: [
    { path: "./THNiramitAS.ttf", weight: "400", style: "normal" },
    { path: "./THNiramitAS-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-niramit",
  display: "swap",
  // TH fonts draw small at a given px size; scale up so existing layouts keep their visual size.
  declarations: [{ prop: "size-adjust", value: "125%" }],
});
