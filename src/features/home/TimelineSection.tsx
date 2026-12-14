"use client";

import { useState } from "react";
import { Check, MapPin } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { TIMELINE } from "./content";
import { useLocale } from "./i18n";

/** Index of the current step for a "yyyy-mm-dd" day: the last step that has started. */
export function currentStep(today: string): number {
  let cur = 0;
  TIMELINE.forEach((s, i) => {
    if (s.from <= today) cur = i;
  });
  return cur;
}

export function TimelineSection({ today }: { today: string }) {
  const current = currentStep(today);
  const [sel, setSel] = useState(current);
  const step = TIMELINE[sel];
  const { t, b } = useLocale();
  const state = (i: number) => (TIMELINE[i].to < today ? t("ดำเนินการแล้ว", "Completed") : i === current ? t("ช่วงปัจจุบัน", "In Progress") : t("กำหนดการถัดไป", "Upcoming"));
  return (
    <section id="timeline" className="scroll-mt-20 border-b border-border/80 bg-card py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("กำหนดการและแผนงานการแข่งขัน ปี 2570", "2027 Games Roadmap")}</h2>
          <DemoBadge />
          <p className="mt-2 text-base text-muted-foreground">{t("ติดตามหมุดหมายสำคัญตั้งแต่วันเปิดรับสมัครจนถึงพิธีปิดและส่งมอบธงเจ้าภาพครั้งที่ 48", "Key institutional milestones from digital athlete registration through the 48th Host Flag Handover.")}</p>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {TIMELINE.map((s, i) => (
            <button key={s.title.th} type="button" aria-pressed={i === sel} onClick={() => setSel(i)}
              className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-150 ${i === sel ? "border-border bg-primary text-primary-foreground shadow-sm dark:border-border dark:bg-primary" : "border-border bg-background text-foreground hover:border-border hover:bg-card dark:border-border dark:bg-muted dark:text-foreground dark:hover:border-border"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold tabular-nums text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                {s.to < today && <Check className="h-4 w-4 text-primary dark:text-primary" aria-hidden="true" />}
              </div>
              <div className="mt-3">
                <p className={`text-[11px] font-medium ${i === sel ? "text-emerald-100" : "text-muted-foreground dark:text-muted-foreground"}`}>{b(s.label)}</p>
                <p className="mt-1 text-xs font-semibold leading-snug">{b(s.title)}</p>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-5 rounded-2xl border border-border bg-background p-6 dark:bg-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">
            <span className="font-mono font-semibold text-primary">{t("ขั้นตอนที่", "Milestone")} {sel + 1} / {TIMELINE.length}</span>
            <span aria-hidden="true">·</span>
            <span>{b(step.label)}</span>
            <span aria-hidden="true">·</span>
            <span>{state(sel)}</span>
          </div>
          <h3 className="mt-2 text-xl font-bold text-foreground">{b(step.title)}</h3>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">{b(step.detail)}</p>
          <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{b(step.place)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
