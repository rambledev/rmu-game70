"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ArrowRight, Calendar, Flame, HeartHandshake, MapPin, X } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { EVENT } from "./content";
import { useLocale } from "./i18n";

const HIDE_KEY = "opening-countdown-hidden-until";
const HIDE_MS = 4 * 3_600_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** Days/hours/minutes/seconds left until `target` (all 0 once passed). */
export function timeLeft(target: number, now: number): [number, number, number, number] {
  const s = Math.max(0, Math.floor((target - now) / 1000));
  return [Math.floor(s / 86_400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
}

/** Welcome pop-up counting down to the opening ceremony; hidden after the ceremony starts. */
export function OpeningCountdown() {
  const target = new Date(EVENT.openingAt).getTime();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(0);
  const [dontShow, setDontShow] = useState(false);
  const { locale, t, b } = useLocale();

  useEffect(() => {
    let hiddenUntil = 0;
    try {
      hiddenUntil = Number(localStorage.getItem(HIDE_KEY)) || 0;
    } catch {
      // storage blocked: show the pop-up
    }
    const t = Date.now();
    if (t >= target || t < hiddenUntil) return;
    const show = setTimeout(() => {
      setNow(Date.now());
      setOpen(true);
    }, 0);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(show);
      clearInterval(id);
    };
  }, [target]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const close = (then?: () => void) => {
    if (dontShow) {
      try {
        localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_MS));
      } catch {
        // storage blocked: it shows again next visit
      }
    }
    setOpen(false);
    then?.();
  };

  if (!open) return null;
  const [d, h, m, s] = timeLeft(target, now);
  const box = "flex min-w-0 flex-col items-center justify-center rounded-2xl border border-border/80 bg-card/80 px-1 py-2.5 shadow-2xs backdrop-blur-md sm:px-2 sm:py-3.5 dark:border-border/70 dark:bg-muted/75";
  return createPortal(
    <>
      <div className="site-dialog-overlay fixed inset-0 z-50 bg-black/50" onClick={() => close()} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-labelledby="opening-countdown-title" aria-describedby="opening-countdown-subtitle" lang={locale}
        className="site-dialog-content bg-background fixed top-[50%] left-[50%] z-50 w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] border shadow-lg outline-none flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-4xl">
        <div className="h-1.5 w-full shrink-0" aria-hidden="true" style={{ backgroundImage: "linear-gradient(90deg, var(--primary), var(--games-highlight))" }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl dark:bg-primary/20" />
          <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl dark:bg-primary/15" />
        </div>
        <div className="relative shrink-0 p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm ring-1 ring-white/25">
                <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden="true" fill="none">
                  <path d="M20 4L33 10.5V22.5C33 29.8 27 34.8 20 37C13 34.8 7 29.8 7 22.5V10.5L20 4Z" stroke="var(--games-highlight)" strokeWidth="2.2" />
                  <text x="20" y="24" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="700" fontFamily="sans-serif">47</text>
                </svg>
              </div>
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <p className="font-mono text-[11px] font-bold tracking-wider text-primary uppercase">RMU GAMES 47 · MAHA SARAKHAM 2027</p>
                <p className="mt-0.5 text-xs font-medium text-muted-foreground">{t("กีฬานักศึกษามหาวิทยาลัยราชภัฏภาคตะวันออกเฉียงเหนือ ครั้งที่ 47", "47th Northeastern Rajabhat University Student Games")}</p>
              </div>
            </div>
            <button type="button" aria-label={t("ปิดหน้าต่างนับถอยหลัง", "Close countdown popup")} onClick={() => close()} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card/70 text-muted-foreground transition-colors hover:border-border hover:bg-card hover:text-foreground dark:bg-muted/70 dark:hover:bg-muted dark:hover:text-white">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="opening-countdown-scroll relative min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6 sm:pb-6">
          <div className="grid min-w-0 grid-cols-1 items-center gap-4 sm:gap-6 md:grid-cols-12">
            <div className="order-2 min-w-0 md:order-1 md:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-xs dark:border-border/70 dark:bg-muted/90">
                <div className="flex items-center justify-center bg-card px-4 py-2 sm:py-3">
                  <Image src="/assets/games/mascots/mascot-pair-transparent.png" alt={t("มาสคอตทางการ อ้ายจาน และ น้องทองกวาว ต้อนรับสู่พิธีเปิดการแข่งขัน ครั้งที่ 47", "Official mascots Ai Jan and Nong Thongkwao welcoming guests to the 47th Opening Ceremony")} width={800} height={600} priority className="h-24 w-full min-w-0 object-contain sm:h-36 md:h-52" />
                </div>
                <div className="grid grid-cols-2 divide-x divide-border/80 border-t border-border/80 bg-muted/90 px-3 py-2.5 text-center dark:divide-border dark:border-border dark:bg-muted/95">
                  <div className="pr-2">
                    <p className="inline-flex items-center justify-center gap-1 text-xs font-bold text-primary"><Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span>{t("อ้ายจาน", "Ai Jan")}</span></p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{t("พลัง · นักกีฬา", "Energy · Athlete")}</p>
                  </div>
                  <div className="pl-2">
                    <p className="inline-flex items-center justify-center gap-1 text-xs font-bold text-primary"><HeartHandshake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span>{t("น้องทองกวาว", "Nong Thongkwao")}</span></p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{t("มิตรภาพ · ต้อนรับ", "Warmth · Welcome")}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="order-1 min-w-0 [overflow-wrap:anywhere] md:order-2 md:col-span-7">
              <p className="text-xs font-semibold tracking-wide text-(--games-highlight-foreground) uppercase">{t("พิธีเปิดการแข่งขันอย่างเป็นทางการ", "Official Opening Ceremony")}</p>
              <h2 id="opening-countdown-title" className="mt-1.5 text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-[1.75rem]">{t("นับถอยหลังสู่พิธีเปิดการแข่งขัน", "Countdown to the Opening Ceremony")}</h2>
              <DemoBadge />
              <p id="opening-countdown-subtitle" className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("ร่วมต้อนรับทัพนักศึกษาทั้ง 11 มหาวิทยาลัยราชภัฏภาคอีสาน สู่การจุดคบเพลิงแห่งมิตรภาพ ณ จังหวัดมหาสารคาม", "Join 11 Northeastern Rajabhat University delegations for the lighting of the 47th Games cauldron in Maha Sarakham.")}</p>
              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-foreground dark:text-muted-foreground">
                <span className="inline-flex min-w-0 items-center gap-1.5"><Calendar className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" /><span>{b(EVENT.openingLabel)}</span></span>
                <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" /><span>{b(EVENT.openingVenue)}</span></span>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 sm:mt-5 sm:gap-3" aria-label={t("เวลาที่เหลือก่อนพิธีเปิดการแข่งขัน", "Time remaining until the Opening Ceremony")}>
                {([[d, t("วัน", "Days")], [h, t("ชั่วโมง", "Hours")], [m, t("นาที", "Minutes")], [s, t("วินาที", "Seconds")]] as const).map(([v, label], i) => (
                  <div key={label} className={box}>
                    <span className="font-mono text-2xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-3xl">{i === 0 ? v : pad(v)}</span>
                    <span className="mt-0.5 text-[11px] font-semibold text-muted-foreground sm:mt-1 sm:text-xs">{label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:mt-5 sm:flex-row sm:items-center sm:gap-2.5">
                <button type="button" autoFocus onClick={() => close()} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors duration-150 hover:bg-primary sm:flex-1">
                  <span>{t("เข้าสู่เว็บไซต์", "Enter Website")}</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => close(() => document.getElementById("timeline")?.scrollIntoView({ behavior: "smooth" }))} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl border border-border/90 bg-card/90 px-4 py-2 text-sm font-semibold text-foreground transition-colors duration-150 hover:border-border hover:bg-card hover:text-primary sm:flex-1 dark:border-border dark:bg-muted/90">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{t("ดูกำหนดการ", "View Schedule")}</span>
                </button>
              </div>
              <div className="mt-3.5 flex items-center justify-center sm:justify-start">
                <label htmlFor="countdown-dont-show-again" className="inline-flex cursor-pointer items-center gap-2.5 select-none text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
                  <input id="countdown-dont-show-again" type="checkbox" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} className="h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-ring focus:ring-2 focus:ring-ring/40" />
                  <span>{t("ไม่ต้องแสดงอีก (4 ชั่วโมง)", "Don't show again (4 hours)")}</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
