"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { Dialog } from "./Dialog";
import { GUIDE_ITEMS } from "./content";
import { useLocale } from "./i18n";

const LINK = "inline-flex min-h-11 items-center justify-self-start rounded-sm text-start text-sm font-medium text-foreground hover:text-primary hover:underline hover:underline-offset-4 dark:text-foreground dark:hover:text-primary";

export function Hub({ stats, hasNews }: { stats: { universities: number; athletes: number; officials: number; sports: number; events: number; venues: number }; hasNews: boolean }) {
  const [dialog, setDialog] = useState<"guide" | "register" | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const { t, b, num } = useLocale();
  const items = [
    [t("มหาวิทยาลัยราชภัฏ", "Rajabhat universities"), stats.universities],
    [t("นักกีฬาเข้าร่วม", "Student athletes"), stats.athletes],
    [t("ผู้ฝึกสอนและเจ้าหน้าที่", "Coaches and officials"), stats.officials],
    [t("ชนิดกีฬาหลัก", "Sports"), stats.sports],
    [t("รายการชิงชัย", "Medal events"), stats.events],
    [t("สนามแข่งขันมาตรฐาน", "Competition venues"), stats.venues],
  ] as const;
  return (
    <div id="hub" className="scroll-mt-16 border-y border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <nav aria-label={t("ข้อมูลและบริการการแข่งขัน", "Games information and services")} className="grid grid-cols-2 items-center gap-x-3 py-2 min-[360px]:grid-cols-3 sm:flex sm:flex-wrap sm:gap-x-7">
          <a href="#medals" className={LINK}>{t("เหรียญรางวัล", "Medals")}</a>
          <a href="#sports" className={LINK}>{t("ชนิดกีฬา", "Sports")}</a>
          {hasNews && <a href="#news" className={LINK}>{t("ข่าวการแข่งขัน", "Games news")}</a>}
          <button type="button" className={LINK} onClick={() => setDialog("guide")}>{t("คู่มือการแข่งขัน", "Games handbook")}</button>
          <button type="button" className={LINK} onClick={() => setDialog("register")}>{t("ลงทะเบียน", "Register")}</button>
          <button type="button" aria-expanded={statsOpen} aria-controls="games-statistics" className={`${LINK} gap-1.5 sm:ml-auto`} onClick={() => setStatsOpen((v) => !v)}>
            {t("ภาพรวมงาน", "Games at a glance")}
            <ChevronDown className={`size-4 shrink-0 transition-transform ${statsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </nav>
        <div id="games-statistics" hidden={!statsOpen}>
          <DemoBadge />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-t border-border py-6 sm:grid-cols-3 lg:grid-cols-6">
            {items.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end gap-1">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-sans text-2xl font-bold tabular-nums text-foreground">{num(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <Dialog open={dialog === "guide"} onClose={() => setDialog(null)} title={t("ระเบียบและคู่มือ", "Competition documents")}>
        <ul>{GUIDE_ITEMS.map((g) => <li key={g.th}>{b(g)}</li>)}</ul>
        <p>{t("รอประกาศจากผู้จัดการแข่งขัน", "Awaiting publication by the organizers.")}</p>
      </Dialog>
      <Dialog open={dialog === "register"} onClose={() => setDialog(null)} title={t("ลงทะเบียนนักกีฬา", "Athlete registration")}>
        <p>{t("ยังไม่เปิดรับลงทะเบียนนักกีฬา", "Athlete registration is not open yet.")}</p>
      </Dialog>
    </div>
  );
}
