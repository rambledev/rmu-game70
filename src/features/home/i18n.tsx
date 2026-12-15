"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** Public home page language (Thai default, English via the header EN/TH button). */
export type Locale = "th" | "en";
export interface Bi { th: string; en: string }

const Ctx = createContext<{ locale: Locale; setLocale: (l: Locale) => void; mock: boolean } | null>(null);

/** `mock` = the admin's "show mock data" switch; sample sections and "fictional data" badges render only when on. */
export function LocaleProvider({ children, mock }: { children: ReactNode; mock: boolean }) {
  const [locale, setLocale] = useState<Locale>("th");
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return <Ctx.Provider value={{ locale, setLocale, mock }}>{children}</Ctx.Provider>;
}

const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-01-21" → "21 ม.ค. 2570" / "21 Jan 2027" */
export function formatDay(day: string, locale: Locale): string {
  const [y, m, d] = day.split("-").map(Number);
  return locale === "th" ? `${d} ${TH_MONTHS[m - 1]} ${y + 543}` : `${d} ${EN_MONTHS[m - 1]} ${y}`;
}

export function useLocale() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("LocaleProvider required");
  const { locale } = ctx;
  return {
    ...ctx,
    /** Pick the text for the current language. */
    t: (th: string, en: string) => (locale === "th" ? th : en),
    /** Pick from a bilingual value; falls back to Thai when the English text is missing. */
    b: (v: Bi | { th: string; en: string | null }) => (locale === "th" ? v.th : v.en || v.th),
    num: (n: number) => n.toLocaleString(locale === "th" ? "th-TH" : "en-US"),
    day: (iso: string) => formatDay(iso, locale),
  };
}
