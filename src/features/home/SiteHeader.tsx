"use client";

import { useState } from "react";
import Link from "next/link";
import { Command, Contrast, Info, Menu } from "lucide-react";
import { DEMO_NOTICE, EVENT } from "./content";
import { useLocale } from "./i18n";

const NAV = [
  ["/#schedule", "ตารางแข่งขัน", "Schedule"],
  ["/#livestream", "ถ่ายทอดสด", "Broadcasts"],
  ["/#medals", "สรุปเหรียญ", "Medals"],
  ["/#sports", "ชนิดกีฬา", "Sports"],
  ["/#venues", "สนามแข่งขัน", "Venues"],
] as const;

export function toggleTheme() {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem("site-theme", dark ? "dark" : "light");
  } catch {
    // storage blocked (private mode): the toggle still works for this page view
  }
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { locale, setLocale, t } = useLocale();
  return (
    <header lang={locale} className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link aria-label={EVENT.brand} className="flex min-w-0 items-center gap-2" href="/">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-primary-foreground shadow-(--shadow-soft)" style={{ backgroundImage: "var(--gradient-primary)" }}>
            <Command className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="hidden flex-col leading-tight sm:flex">
            <span className="truncate text-sm font-bold tracking-tight">{EVENT.brand}</span>
            <span className="text-[10px] text-muted-foreground">{EVENT.brandSub}</span>
          </span>
        </Link>
        <nav className="ml-6 hidden items-center gap-1 lg:flex">
          {NAV.map(([href, th, en]) => (
            <a key={href} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground" href={href}>{t(th, en)}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="min-h-11 px-1 text-sm" aria-label={t("Switch to English", "เปลี่ยนเป็นภาษาไทย")} onClick={() => setLocale(locale === "th" ? "en" : "th")}>{t("EN", "TH")}</button>
          <button type="button" className="grid size-11 place-items-center" aria-label={t("สลับโหมดสว่างหรือมืด", "Toggle color mode")} onClick={toggleTheme}>
            <Contrast size={18} aria-hidden="true" />
          </button>
          <button type="button" className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-all outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 size-9 shrink-0 lg:hidden" aria-label={open ? t("ปิดเมนู", "Close menu") : t("เปิดเมนู", "Open menu")} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((v) => !v)}>
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      {open && (
        <div id="mobile-menu" className="border-t border-border/60 bg-background lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-3">
            {NAV.map(([href, th, en]) => (
              <a key={href} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-secondary" href={href} onClick={() => setOpen(false)}>{t(th, en)}</a>
            ))}
          </div>
        </div>
      )}
      {DEMO_NOTICE && (
        <aside lang={locale} data-demo-notice="banner" aria-labelledby="demo-notice-title" className="border-y border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <div className="mx-auto flex max-w-7xl items-start gap-2 px-4 py-2 sm:px-6">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p id="demo-notice-title" className="text-sm font-semibold">{t("เว็บไซต์สาธิต — ใช้ข้อมูลสมมติ", "Demo website — fictional data")}</p>
              <p className="mt-0.5 text-xs leading-relaxed">{t("ตารางแข่งขัน ผลคะแนน เหรียญรางวัล และข่าว จัดทำเพื่อสาธิตระบบ กรุณาตรวจสอบข้อมูลการแข่งขันจริงจากประกาศของผู้จัดงาน", "Schedules, scores, medal standings, and news are provided for demonstration. Please refer to the organizers’ official announcements for actual event information.")}</p>
            </div>
          </div>
        </aside>
      )}
    </header>
  );
}

export function SkipLink() {
  const { t } = useLocale();
  return <a className="sr-only focus:not-sr-only" href="#main-content">{t("ข้ามไปเนื้อหาหลัก", "Skip to content")}</a>;
}
