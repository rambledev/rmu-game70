"use client";

import { useState } from "react";
import Image from "next/image";
import { Download, Play, ZoomIn } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { Dialog } from "./Dialog";
import { MEDIA, MEDIA_KIND_LABEL, type MediaKind } from "./content";
import { useLocale } from "./i18n";

const TAB = "h-9 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors duration-150";

export function MediaSection() {
  const [kind, setKind] = useState<MediaKind | "ALL">("ALL");
  const [open, setOpen] = useState<number | null>(null);
  const { t, b } = useLocale();
  const tabs: [MediaKind | "ALL", string][] = [["ALL", t("ทั้งหมด", "All")], ...(Object.entries(MEDIA_KIND_LABEL) as [MediaKind, { th: string; en: string }][]).map(([k, v]) => [k, b(v)] as [MediaKind, string])];
  const item = open == null ? null : MEDIA[open];
  return (
    <section id="media" className="scroll-mt-20 border-b border-border/80 bg-card py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("คลังภาพและวิดีโอการแข่งขัน", "Photo & Video Media Center")}</h2>
            <DemoBadge />
            <p className="mt-2 text-base text-muted-foreground">{t("ภาพบรรยากาศความประทับใจ ไฮไลท์จังหวะสำคัญ และวิดีโอสรุปการแข่งขันความละเอียดสูงสำหรับสื่อและนักศึกษา", "High-resolution photography, match highlights, and recap videos available for press and students.")}</p>
          </div>
          <div role="tablist" aria-label={t("กรองคลังภาพและวิดีโอ", "Filter media gallery")} className="inline-flex flex-wrap items-center gap-1 self-start rounded-xl bg-muted p-1 md:self-auto">
            {tabs.map(([v, label]) => (
              <button key={v} type="button" role="tab" aria-selected={kind === v} onClick={() => setKind(v)}
                className={`${TAB} ${kind === v ? "bg-card text-foreground shadow-xs dark:bg-muted dark:text-foreground" : "text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-white"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MEDIA.map((m, i) =>
            kind !== "ALL" && m.kind !== kind ? null : (
              <button key={m.title.th} type="button" onClick={() => setOpen(i)}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-background text-left transition-all duration-150 hover:border-border/50 dark:border-border dark:bg-muted dark:hover:border-border/50 ${m.wide && kind === "ALL" ? "sm:col-span-2 lg:col-span-2" : ""}`}>
                <div className={`relative w-full overflow-hidden bg-muted dark:bg-muted ${m.wide && kind === "ALL" ? "aspect-[16/9]" : "aspect-[4/3]"}`}>
                  <Image src={m.image} alt={b(m.title)} width={800} height={600} sizes="(max-width: 640px) 100vw, 40vw" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
                  <div className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/65 text-white backdrop-blur-xs">
                    {m.kind === "video" ? <Play className="h-4 w-4 fill-current" aria-hidden="true" /> : <ZoomIn className="h-4 w-4" aria-hidden="true" />}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                    <div className="flex items-center gap-2 text-xs text-foreground">
                      <span className="font-semibold uppercase tracking-wide text-muted-foreground">{b(MEDIA_KIND_LABEL[m.kind])}</span>
                      <span aria-hidden="true">·</span>
                      <span>{b(m.date)}</span>
                      {m.duration && (<><span aria-hidden="true">·</span><span className="font-mono tabular-nums">{m.duration}</span></>)}
                    </div>
                    <h3 className="mt-1.5 text-base font-bold leading-snug text-white">{b(m.title)}</h3>
                  </div>
                </div>
              </button>
            ),
          )}
        </div>
      </div>
      <Dialog open={item != null} onClose={() => setOpen(null)} title={item ? b(item.title) : ""}>
        {item && open != null && (
          <div>
            <div className="overflow-hidden rounded-xl bg-slate-950">
              <Image src={item.image} alt={b(item.title)} width={800} height={600} sizes="768px" className="max-h-[60vh] w-full object-contain" />
            </div>
            <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm text-foreground">{b(item.caption)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{b(item.date)} · {item.credit}</p>
              </div>
              <a href={item.image} download={`media-${open + 1}${item.image.slice(item.image.lastIndexOf("."))}`} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary">
                <Download className="size-4" aria-hidden="true" /><span>{t("ดาวน์โหลดภาพความละเอียดสูง", "Download High-Res")}</span>
              </a>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  );
}
