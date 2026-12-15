"use client";

import Image from "next/image";
import { CalendarDays, MapPin, Radio } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { EVENT } from "./content";
import { useLocale } from "./i18n";

export function Hero() {
  const { b, t, mock } = useLocale();
  return (
    <section id="top" aria-labelledby="games-title" className="scroll-mt-16 bg-card">
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 py-8 sm:px-6 sm:py-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-8 lg:gap-14 lg:py-14">
        <div className="min-w-0">
          <div className="mb-3"><DemoBadge /></div>
          <h1 id="games-title" className="text-[clamp(1.875rem,3.6vw,3rem)] font-bold leading-[1.25] tracking-tight text-pretty text-foreground">
            {b(EVENT.title)} <span className="whitespace-nowrap">{b(EVENT.edition)}</span>
          </h1>
          <div className="mt-4 flex flex-wrap gap-x-5 text-muted-foreground">
            {/* Placeholder dates until the programme is final: shown only with mock data. */}
            {mock && (
              <span className="inline-flex min-h-8 items-center gap-2 text-sm sm:text-base">
                <CalendarDays className="size-4 shrink-0 text-primary" aria-hidden="true" />{b(EVENT.dates)}
              </span>
            )}
            <a href="#venues" className="inline-flex min-h-8 items-center gap-2 rounded-sm text-sm hover:underline hover:underline-offset-4 sm:text-base">
              <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />{b(EVENT.host)}
            </a>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 sm:mt-7 sm:gap-x-6">
            <a href="#schedule" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary">{t("ดูตารางแข่ง", "Match schedule")}</a>
            <a href="#livestream" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-foreground hover:underline hover:underline-offset-4">
              <Radio className="size-4" aria-hidden="true" />{t("ถ่ายทอดสด", "Broadcasts")}
            </a>
            <a href="#live" className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-foreground underline decoration-slate-400 underline-offset-4 hover:text-primary">{t("ผลการแข่งขันสด", "Live scores")}</a>
          </div>
        </div>
        <figure className="mx-auto w-full max-w-48 sm:max-w-64 md:max-w-96">
          <div className="isan-silk-pattern aspect-[4/3] overflow-hidden rounded-t-[48%] bg-(--games-mascot-surface)">
            <Image src="/assets/games/mascots/mascot-pair-transparent.png" alt={t("มาสคอตคู่ในชุดผ้าพื้นถิ่นอีสานยืนไหว้ต้อนรับ", "Two mascots in traditional Isan dress greet visitors with a wai")} width={1451} height={1084} priority sizes="(max-width: 768px) 50vw, 384px" className="h-full w-full object-contain" />
          </div>
          <figcaption className="mt-2 text-center text-xs leading-relaxed text-muted-foreground">{t("มาสคอตอ้ายจานและน้องทองกวาว", "Ai Jan and Nong Thongkwao, the official games mascots")}</figcaption>
        </figure>
      </div>
    </section>
  );
}
