"use client";

import { useState } from "react";
import { CalendarDays, MapPin, Navigation } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { showInSchedule } from "./Dialog";
import { venuePhoto } from "./content";
import { useLocale } from "./i18n";

export interface HomeVenue {
  id: string; name: string; description: string | null; sportNames: string[];
  latitude: number | null; longitude: number | null; image: string | null; directions: string | null;
}

/** Pin positions (% of the map box): real coordinates scaled into the box, or a fixed spread when missing. */
const FALLBACK = [[46, 42], [60, 54], [74, 36], [34, 60], [52, 72], [26, 38], [66, 22], [82, 64]];
export function pinPositions(venues: { latitude: number | null; longitude: number | null }[]): [number, number][] {
  const pts = venues.filter((v) => v.latitude != null && v.longitude != null) as { latitude: number; longitude: number }[];
  const [minLat, maxLat] = [Math.min(...pts.map((p) => p.latitude)), Math.max(...pts.map((p) => p.latitude))];
  const [minLng, maxLng] = [Math.min(...pts.map((p) => p.longitude)), Math.max(...pts.map((p) => p.longitude))];
  const scale = (v: number, lo: number, hi: number) => (hi - lo < 1e-9 ? 50 : 15 + ((v - lo) / (hi - lo)) * 70);
  return venues.map((v, i) =>
    pts.length > 1 && v.latitude != null && v.longitude != null
      ? [Math.round(scale(v.longitude, minLng, maxLng)), Math.round(100 - scale(v.latitude, minLat, maxLat))]
      : (FALLBACK[i % FALLBACK.length] as [number, number]),
  );
}

export function VenuesSection({ venues }: { venues: HomeVenue[] }) {
  const [idx, setIdx] = useState(0);
  const { t } = useLocale();
  const pins = pinPositions(venues);
  const v = venues[idx];
  return (
    <section id="venues" aria-labelledby="venues-title" className="scroll-mt-20 border-y border-border bg-muted py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 id="venues-title" className="text-2xl font-bold text-foreground sm:text-3xl">{t("สนามแข่งขันและแผนที่", "Venues and map")}</h2>
        <DemoBadge />
        {!v ? (
          <p className="mt-5 text-sm text-muted-foreground">{t("รอประกาศสนามแข่งขัน", "Venues will be announced here.")}</p>
        ) : (
          <div className="mt-5 grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
            <div className="min-w-0">
              <label htmlFor="venue-selector" className="mb-1.5 block text-sm font-semibold text-foreground">{t("เลือกสนาม", "Choose a venue")}</label>
              <select id="venue-selector" aria-controls="venue-details" value={idx} onChange={(e) => setIdx(Number(e.target.value))} className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground dark:bg-muted">
                {venues.map((x, i) => <option key={x.id} value={i}>{i + 1}. {x.name}</option>)}
              </select>
              <div role="group" aria-label={t("แผนที่สนามแข่งขัน", "Competition venue map")} className="relative mt-3 aspect-[2/1] w-full min-h-52 overflow-hidden rounded-xl border border-border/15 bg-muted dark:border-border">
                <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
                  <path d="M0 48 L100 45 M42 0 L46 60" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted-foreground" />
                  <path d="M22 18 C40 16,60 22,82 18" fill="none" stroke="currentColor" strokeDasharray="2 2" className="text-primary/25" />
                  <rect x="38" y="18" width="16" height="14" rx="3" className="fill-emerald-800/15 dark:fill-emerald-300/15" />
                  <ellipse cx="74" cy="21" rx="9" ry="5" className="fill-sky-500/20 dark:fill-sky-400/25" />
                </svg>
                {venues.map((x, i) => (
                  <button key={x.id} type="button" aria-pressed={i === idx} aria-controls="venue-details" aria-label={`${i + 1}. ${x.name}`} title={x.name} onClick={() => setIdx(i)}
                    style={{ left: `${pins[i][0]}%`, top: `${pins[i][1]}%` }}
                    className={`absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-sm font-bold tabular-nums ${i === idx ? "z-10 border-border bg-primary text-primary-foreground ring-2 ring-white dark:border-border dark:bg-primary dark:text-primary-foreground dark:ring-ring" : "border-border bg-card text-foreground hover:border-border hover:text-primary dark:border-border dark:bg-muted dark:text-foreground"}`}>
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>
            <article id="venue-details" className="min-w-0 lg:pt-7">
              <div className="mb-4 h-28 overflow-hidden rounded-lg sm:h-36">
                {/* eslint-disable-next-line @next/next/no-img-element -- uploaded venue photo is served by our own API route */}
                <img src={v.image ?? venuePhoto(v.name)} alt={v.name} loading="lazy" width={800} height={600} className="size-full object-cover" />
              </div>
              <h3 className="text-lg font-bold leading-snug text-foreground">{v.name}</h3>
              {v.description && <p className="mt-1 text-sm text-muted-foreground">{v.description}</p>}
              {v.sportNames.length > 0 && <p className="mt-2 text-sm text-foreground">{v.sportNames.join(", ")}</p>}
              {v.latitude != null && v.longitude != null && (
                <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {v.latitude.toFixed(5)}, {v.longitude.toFixed(5)}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <button type="button" onClick={() => showInSchedule({ venue: v.name })} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary">
                  <CalendarDays className="size-4" aria-hidden="true" />{t("ดูตารางแข่งสนามนี้", "Venue Schedule")}
                </button>
                {v.directions && (
                  <a href={v.directions} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-semibold text-primary hover:underline">
                    <Navigation className="size-4" aria-hidden="true" />{t("นำทาง Google Maps", "Google Maps Directions")}
                  </a>
                )}
              </div>
            </article>
          </div>
        )}
      </div>
    </section>
  );
}
