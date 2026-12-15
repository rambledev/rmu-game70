"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, Clock } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { Dialog } from "./Dialog";
import { NEWS_CATEGORY, NEWS_FALLBACK_IMAGES } from "./content";
import type { HomeData } from "@/services/home.service";
import { useLocale } from "./i18n";

type News = HomeData["news"][number];
const imageOf = (n: News) => n.image ?? NEWS_FALLBACK_IMAGES[[...n.id].reduce((s, c) => s + c.charCodeAt(0), 0) % NEWS_FALLBACK_IMAGES.length];

export function NewsSection({ news }: { news: News[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const { t, b, day } = useLocale();
  if (news.length === 0) return null;
  const [lead, ...rest] = news;
  const item = open == null ? null : news[open];
  return (
    <section id="news" className="scroll-mt-20 border-b border-border/80 bg-background py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("ข่าวประชาสัมพันธ์และประกาศคณะกรรมการ", "News & Official Bulletins")}</h2>
          <DemoBadge />
          <p className="mt-2 text-base text-muted-foreground">{t("ความเคลื่อนไหวล่าสุด ประกาศสำคัญ และบทสรุปไฮไลท์จากสนามแข่งขัน", "Latest press announcements, technical committee notices, and competition highlights.")}</p>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card lg:col-span-7 dark:bg-muted">
            <div className="aspect-[16/9] w-full overflow-hidden bg-muted">
              <Image unoptimized={Boolean(lead.image)} src={imageOf(lead)} alt={b(lead.title)} width={800} height={600} sizes="(max-width: 640px) 100vw, 40vw" className="h-full w-full object-cover" />
            </div>
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-primary">{b(NEWS_CATEGORY[lead.category])}</span>
                  <span aria-hidden="true">·</span>
                  <span>{day(lead.date)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{lead.readMinutes} {t("นาที", "min read")}</span>
                </div>
                <h3 className="mt-3 text-xl font-bold leading-snug text-foreground sm:text-2xl">{b(lead.title)}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{b(lead.lead)}</p>
              </div>
              <div className="mt-6">
                <button type="button" onClick={() => setOpen(0)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary">
                  <span>{t("อ่านต่อฉบับเต็ม", "Read Full Story")}</span><ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
          <div className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card lg:col-span-5 dark:bg-muted">
            {rest.map((n, i) => (
              <article key={n.id} className="flex gap-4 p-4 transition-colors hover:bg-muted/70 dark:hover:bg-muted/40">
                <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                  <Image unoptimized={Boolean(n.image)} src={imageOf(n)} alt={b(n.title)} width={800} height={600} sizes="96px" className="h-full w-full object-cover" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="font-semibold text-primary">{b(NEWS_CATEGORY[n.category])}</span>
                      <span aria-hidden="true">·</span>
                      <span>{day(n.date)}</span>
                    </div>
                    <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-foreground">{b(n.title)}</h3>
                  </div>
                  <button type="button" onClick={() => setOpen(i + 1)} className="mt-2 inline-flex items-center gap-1 self-start text-xs font-semibold text-primary hover:underline">
                    <span>{t("อ่านต่อฉบับเต็ม", "Read Full Story")}</span><ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
      <Dialog open={item != null} onClose={() => setOpen(null)} title={item ? b(item.title) : ""}>
        {item && (
          <div>
            <div className="mb-4 aspect-[16/9] overflow-hidden rounded-xl bg-muted">
              <Image unoptimized={Boolean(item.image)} src={imageOf(item)} alt={b(item.title)} width={800} height={600} sizes="512px" className="h-full w-full object-cover" />
            </div>
            <p className="text-xs font-medium text-muted-foreground">{day(item.date)} · {item.readMinutes} {t("นาทีในการอ่าน", "min read")}</p>
            <p className="mt-3 text-base font-medium leading-relaxed text-foreground">{b(item.lead)}</p>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
              {item.body.map((p, i) => <p key={i}>{b(p)}</p>)}
            </div>
          </div>
        )}
      </Dialog>
    </section>
  );
}
