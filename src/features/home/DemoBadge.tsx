"use client";

import { Info } from "lucide-react";
import { useLocale } from "./i18n";
import { DEMO_NOTICE } from "./content";

export function DemoBadge() {
  const { locale, t } = useLocale();
  if (!DEMO_NOTICE) return null;
  return (
    <span lang={locale} data-demo-notice="badge" className="inline-flex w-fit items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      <Info className="size-3 shrink-0" aria-hidden="true" />
      {t("ข้อมูลสมมติ", "Fictional data")}
    </span>
  );
}

/** Small university crest: colour square with a shield outline and the English code. */
export function UniBadge({ code, primary, secondary }: { code: string; primary: string; secondary: string }) {
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center rounded-xl font-sans font-bold tracking-tight select-none h-8 w-8 text-[10px]" style={{ backgroundColor: primary, color: "#FFFFFF" }} aria-hidden="true">
      <svg viewBox="0 0 40 40" className="pointer-events-none absolute inset-0 h-full w-full opacity-25" fill="none">
        <path d="M20 4L34 11V24C34 31 27.5 35.5 20 37.5C12.5 35.5 6 31 6 24V11L20 4Z" stroke={secondary} strokeWidth="2" />
      </svg>
      <span className="relative z-10 leading-none">{code}</span>
    </div>
  );
}
