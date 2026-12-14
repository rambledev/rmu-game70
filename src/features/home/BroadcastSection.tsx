"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { useLocale } from "./i18n";
import { streamPlatform } from "@/lib/stream";
import type { HomeFixture } from "@/services/home.service";

const TABS = [["ALL", "ทั้งหมด", "All"], ["LIVE", "กำลังแข่งขัน", "In progress"], ["SCHEDULED", "ยังไม่เริ่ม", "Upcoming"]] as const;

export function BroadcastSection({ rows }: { rows: HomeFixture[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("ALL");
  const shown = rows.filter((r) => tab === "ALL" || r.status === tab);
  const { t, day } = useLocale();
  return (
    <section id="livestream" aria-labelledby="broadcast-heading" className="scroll-mt-20 border-b border-border bg-card py-9 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-5">
          <h2 id="broadcast-heading" className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("โปรแกรมถ่ายทอดสด", "Broadcast schedule")}</h2>
          <DemoBadge />
          <a href="#live" className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline">{t("ดูผลการแข่งขันสด", "View live scores")}</a>
        </div>
        <div role="group" aria-label={t("กรองตามสถานะการแข่งขัน", "Filter by match status")} className="mt-2 flex flex-wrap gap-x-5 border-b border-border">
          {TABS.map(([v, th, en]) => (
            <button key={v} type="button" aria-pressed={tab === v} onClick={() => setTab(v)}
              className={`min-h-11 border-b-2 px-1 text-sm font-semibold transition-colors ${tab === v ? "border-border text-primary dark:border-border dark:text-primary" : "border-transparent text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-white"}`}>
              {t(th, en)}
            </button>
          ))}
        </div>
        <ul aria-labelledby="broadcast-heading" className="divide-y divide-border">
          {shown.map((r) => {
            const p = r.streamUrl ? streamPlatform(r.streamUrl) : null;
            const teams = r.home && r.away ? ` · ${r.home.code} ${t("พบ", "vs")} ${r.away.code}` : "";
            return (
              <li key={r.id} className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 py-3 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-5">
                <div>
                  <time className="block text-base font-semibold tabular-nums text-foreground">{r.time || "–"}</time>
                  {r.status === "LIVE" ? (
                    <span className="block text-xs text-red-700 dark:text-red-300">{t("กำลังแข่งขัน", "In progress")}</span>
                  ) : (
                    <span className="block text-xs text-muted-foreground">{r.date ? day(r.date) : t("ยังไม่เริ่ม", "Upcoming")}</span>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold leading-snug text-foreground sm:text-base">{r.title.replace(" · ", " ")}{teams}</p>
                  {(r.venue || r.venueName) && <p className="mt-1 text-sm leading-snug text-muted-foreground">{r.venue || r.venueName}</p>}
                </div>
                {r.streamUrl && p && (
                  <a href={r.streamUrl} target="_blank" rel="noopener noreferrer" className="col-start-2 inline-flex min-h-11 items-center gap-1.5 justify-self-start rounded-sm text-sm font-semibold text-primary hover:underline sm:col-start-3">
                    {p.key === "other" ? t("รับชมถ่ายทอดสด", "Watch live") : t(`รับชมทาง ${p.label}`, `Watch on ${p.label}`)}
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
        {!shown.length && <p role="status" className="mt-3 text-sm text-muted-foreground">{t("รอลิงก์รับชมจากผู้จัดการแข่งขัน", "Viewing links have yet to be published.")}</p>}
      </div>
    </section>
  );
}
