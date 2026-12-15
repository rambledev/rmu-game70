"use client";

import { useState, type CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { Marquee } from "./Marquee";
import { PARTNERS } from "./partners";
import { useLocale } from "./i18n";

const HEADING = "text-xl font-bold leading-snug text-foreground sm:text-2xl dark:text-foreground";

export function UniversitiesPartners({ universities }: { universities: { id: string; code: string; nameTh: string; nameEn: string; primary: string; secondary: string; url: string | null; host: boolean }[] }) {
  const [paused, setPaused] = useState(false);
  const { t, b, mock } = useLocale();
  const newTab = <span className="sr-only">{t("เปิดเว็บไซต์ในแท็บใหม่", "Opens website in a new tab")}</span>;
  const cards = universities.map((u) => {
    const body = (
      <>
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span aria-hidden="true" className="uni-colors h-5 w-1.5 shrink-0 rounded-sm" />
          <span translate="no" className="font-sans text-xl font-bold text-foreground">{u.code}</span>
          {u.host && <span className="text-xs font-medium text-primary">{t("เจ้าภาพ", "Host")}</span>}
        </span>
        <span className="text-sm leading-relaxed wrap-break-word text-muted-foreground">{t(u.nameTh, u.nameEn)}</span>
      </>
    );
    const cls = "uni-identity-card flex h-full touch-manipulation flex-col gap-2 rounded-xl border border-border bg-card px-4 py-3.5 dark:bg-muted";
    const style = { "--uni-primary": u.primary, "--uni-secondary": u.secondary } as CSSProperties;
    return {
      key: u.id,
      node: u.url ? (
        <a href={u.url} target="_blank" rel="noopener noreferrer" className={cls} style={style}>{body}{newTab}</a>
      ) : (
        <div className={cls} style={style}>{body}</div>
      ),
    };
  });
  return (
    <div className="bg-muted">
      <div className="mx-auto grid max-w-7xl gap-7 px-4 py-10 sm:gap-10 sm:px-6 sm:py-14">
        <section id="universities" aria-labelledby="universities-heading" className="min-w-0 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <h2 id="universities-heading" className={HEADING}>{t("มหาวิทยาลัยที่เข้าร่วม", "Participating Universities")}</h2>
            <DemoBadge />
            <button type="button" onClick={() => setPaused((v) => !v)} className="marquee-motion-controls inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground hover:bg-emerald-50 hover:text-primary dark:hover:bg-muted">
              {paused ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
              {paused ? t("เลื่อนต่อ", "Resume scrolling") : t("หยุดเลื่อน", "Pause scrolling")}
              <span className="sr-only">{t(" รายชื่อมหาวิทยาลัยและผู้สนับสนุน", " universities and sponsors")}</span>
            </button>
          </div>
          <Marquee label={t("มหาวิทยาลัยที่เข้าร่วม", "Participating Universities")} direction="left" paused={paused} className="university-marquee" items={cards} />
        </section>
        {/* Sample sponsors: shown only with mock data. */}
        {mock && <section id="partners" aria-labelledby="partners-heading" className="min-w-0 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <h2 id="partners-heading" className={HEADING}>{t("ผู้สนับสนุนและพันธมิตร", "Sponsors & Partners")}</h2>
            <DemoBadge />
          </div>
          <Marquee label={t("ผู้สนับสนุนและพันธมิตร", "Sponsors & Partners")} direction="right" paused={paused} className="sponsor-marquee mt-3 rounded-xl bg-card dark:bg-muted" items={PARTNERS.map((p) => ({
            key: p.url,
            node: (
              <a href={p.url} target="_blank" rel="noopener noreferrer" title={b(p.name)} className="group flex h-full touch-manipulation flex-col items-center justify-start gap-2 rounded-md px-3 py-2 text-center text-muted-foreground hover:bg-muted hover:text-primary">
                <span className="sr-only">{b(p.name)}</span>
                <span aria-hidden="true" translate="no" className="partner-logo flex h-11 w-full items-center justify-center">{p.logo}</span>
                <span className="text-xs leading-relaxed wrap-break-word group-hover:underline">{b(p.category)}</span>
                {newTab}
              </a>
            ),
          }))} />
        </section>}
      </div>
    </div>
  );
}
