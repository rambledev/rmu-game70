"use client";

import { useState } from "react";
import Image from "next/image";
import { Trophy } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { showInSchedule } from "./Dialog";
import { SPORT_GROUPS, type SportGroup } from "./content";
import { useLocale } from "./i18n";

export function SportsSection({ sports }: { sports: { id: string; name: string; nameEn: string | null; eventCount: number; events: string; thumb: string | null; cover: boolean; group: SportGroup }[] }) {
  const [group, setGroup] = useState<SportGroup | "ALL">("ALL");
  const { t, b, num } = useLocale();
  const groups = SPORT_GROUPS.filter((g) => sports.some((s) => s.group === g.value));
  const shown = sports.filter((s) => group === "ALL" || s.group === group);
  return (
    <section id="sports" aria-labelledby="sports-title" className="scroll-mt-20 bg-card py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="sports-title" className="text-2xl font-bold text-foreground sm:text-3xl">{t("ชนิดกีฬา", "Sports")}</h2>
            <DemoBadge />
            <p className="mt-1 text-sm text-muted-foreground">{t("เลือกกีฬาเพื่อดูตารางแข่ง", "Choose a sport to see its matches.")}</p>
          </div>
          <select aria-label={t("กรองตามกลุ่มกีฬา", "Filter by sport category")} value={group} onChange={(e) => setGroup(e.target.value as SportGroup | "ALL")} className="min-h-11 max-w-full rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground dark:bg-muted">
            <option value="ALL">{t("ทุกกลุ่มกีฬา", "All categories")}</option>
            {groups.map((g) => <option key={g.value} value={g.value}>{b(g.label)}</option>)}
          </select>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-x-3 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
          {shown.map((s) => (
            <li key={s.id} className="min-w-0 border-b border-border">
              <button type="button" title={s.events || undefined} aria-label={`${t("ดูตารางแข่ง", "Filter Schedule")} · ${t(s.name, s.nameEn || s.name)}`} onClick={() => showInSchedule({ sportId: s.id })}
                className="group flex h-full min-h-16 w-full items-center gap-2 rounded-md py-2.5 text-start hover:bg-muted sm:gap-3 sm:px-2">
                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-primary sm:size-12">
                  {s.thumb ? <Image src={s.thumb} alt="" width={48} height={48} className={`size-full ${s.cover ? "object-cover" : "object-contain"}`} /> : <Trophy className="size-5" aria-hidden="true" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug text-foreground group-hover:underline">{t(s.name, s.nameEn || s.name)}</span>
                  <span className="block text-xs text-muted-foreground">{num(s.eventCount)} {t("รายการชิงชัย", "events")}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
