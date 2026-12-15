"use client";

import { useEffect, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { SCHEDULE_FILTER_EVENT, type ScheduleFilter } from "./Dialog";
import { useLocale } from "./i18n";
import type { HomeFixture, FixtureStatus, HomeTeam } from "@/services/home.service";

const STATUS_TABS: [FixtureStatus | "ALL", string, string][] = [["ALL", "ทั้งหมด", "All"], ["LIVE", "กำลังแข่งขัน", "Live"], ["SCHEDULED", "รอแข่ง", "Upcoming"], ["FINISHED", "จบแล้ว", "Finished"]];
const PAGE = 20;
const SELECT = "h-11 min-w-0 rounded-md border border-border bg-card px-2 text-sm text-foreground hover:border-border dark:border-border dark:bg-muted dark:text-foreground";

function Team({ team, lead }: { team: HomeTeam; lead: boolean }) {
  const { t } = useLocale();
  return (
    <span className={lead ? "text-primary dark:text-primary" : undefined}>
      <span className="md:hidden">{team.code}</span>
      <span className="hidden md:inline">{t(team.short, team.shortEn)}</span>
    </span>
  );
}

/** Winner, or the side ahead while live. */
function leader(r: HomeFixture): "home" | "away" | null {
  if (r.winner) return r.winner;
  if (r.status !== "LIVE" || r.homeScore == null || r.awayScore == null) return null;
  const [h, a] = [parseFloat(r.homeScore), parseFloat(r.awayScore)];
  return h > a ? "home" : a > h ? "away" : null;
}

function Row({ r }: { r: HomeFixture }) {
  const lead = leader(r);
  const { t, day } = useLocale();
  return (
    <li>
      <details className="group">
        <summary className="grid min-h-16 cursor-pointer list-none grid-cols-[3.6rem_minmax(0,1fr)_1rem] items-center gap-x-2 rounded-sm px-2 py-2.5 hover:bg-emerald-50/60 sm:gap-x-4 sm:px-4 md:grid-cols-[5rem_minmax(0,1fr)_1rem] dark:hover:bg-primary/30 [&::-webkit-details-marker]:hidden">
          <span className="grid gap-0.5">
            <time className="font-sans text-sm font-semibold tabular-nums">{r.time || "–"}</time>
            {r.status === "LIVE" ? (
              <span className="live-blink inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400"><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{t("สด", "Live")}</span>
            ) : (
              <span className="text-xs text-muted-foreground dark:text-muted-foreground">{r.status === "FINISHED" ? t("จบแล้ว", "Final") : t("รอแข่ง", "Upcoming")}</span>
            )}
          </span>
          <span className="grid min-w-0 gap-x-6 gap-y-0.5 md:grid-cols-[minmax(8rem,0.7fr)_minmax(0,1.3fr)] md:items-center">
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 text-sm font-semibold sm:gap-x-4 md:col-start-2 md:row-start-1 md:text-base">
              {r.home && r.away ? (
                <>
                  <Team team={r.home} lead={lead === "home"} />
                  {r.homeScore != null ? (
                    <strong className="whitespace-nowrap font-sans text-base tabular-nums">{r.homeScore} – {r.awayScore}</strong>
                  ) : (
                    <span className="text-xs font-normal text-muted-foreground">{t("พบ", "vs")}</span>
                  )}
                  <Team team={r.away} lead={lead === "away"} />
                </>
              ) : r.ranking.length ? (
                r.ranking.map((p, i) => (
                  <span key={i} className={p.rank === 1 ? "text-primary" : undefined}>
                    {p.rank ? `${p.rank}. ` : ""}<span className="md:hidden">{p.team.code}</span><span className="hidden md:inline">{t(p.team.short, p.team.shortEn)}</span>
                    {p.score ? <span className="ml-1 font-sans text-xs font-normal tabular-nums text-muted-foreground">{p.score}</span> : null}
                  </span>
                ))
              ) : (
                <span className="text-xs font-normal text-muted-foreground">{t("รอประกาศรายชื่อ", "To be announced")}</span>
              )}
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground md:col-start-1 md:row-start-1 md:flex-col">
              <span className="md:text-sm md:font-medium">{t(r.sport, r.sportEn || r.sport)}</span>
              {r.progress && <span className="tabular-nums">{r.progress}</span>}
              {r.progressSet && <span className="tabular-nums">{t(`เซตที่ ${r.progressSet.n}`, `Set ${r.progressSet.n}`)} ({r.progressSet.score})</span>}
            </span>
          </span>
          <ChevronDown className="size-4 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="grid gap-4 bg-muted px-3 py-4 text-sm sm:px-4 md:grid-cols-2 md:px-8 dark:bg-muted/60">
          <div className="space-y-1.5">
            <p className="font-semibold">{r.title}</p>
            {r.home && r.away ? (
              <p>{t(r.home.name, r.home.nameEn)} {t("พบ", "vs")} {t(r.away.name, r.away.nameEn)}</p>
            ) : r.ranking.length ? (
              <p>{r.ranking.map((p) => t(p.team.name, p.team.nameEn)).join(" · ")}</p>
            ) : null}
            <p className="text-muted-foreground">{[r.date && day(r.date), r.time].filter(Boolean).join(" · ")}</p>
            {(r.venue || r.venueName) && (
              <p className="flex items-start gap-1.5 text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {r.venue || r.venueName}
              </p>
            )}
            {r.status !== "SCHEDULED" && <p className="text-xs text-muted-foreground">{t("อัปเดตล่าสุด", "Last updated")} {r.updated}</p>}
          </div>
          {r.periods.length > 0 && r.home && r.away && (
            <table className="w-full max-w-sm self-start text-left text-xs tabular-nums">
              <caption className="mb-1 text-left text-sm font-semibold">{t("คะแนนรายช่วง", "Score breakdown")}</caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="py-1">{t("ช่วงการแข่งขัน", "Period")}</th>
                  <th scope="col" className="py-1 text-right">{r.home.code}</th>
                  <th scope="col" className="py-1 text-right">{r.away.code}</th>
                </tr>
              </thead>
              <tbody>
                {r.periods.map((p) => (
                  <tr key={p.set}>
                    <th scope="row" className="py-1 font-normal">{t(`เซตที่ ${p.set}`, `Set ${p.set}`)}</th>
                    <td className="py-1 text-right">{p.home}</td>
                    <td className="py-1 text-right">{p.away}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <th scope="row" className="pt-1">{t("รวม", "Total")}</th>
                  <td className="pt-1 text-right">{r.homeScore}</td>
                  <td className="pt-1 text-right">{r.awayScore}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </details>
    </li>
  );
}

export function ScheduleSection({ day, rows, sports, universities }: {
  day: string | null;
  rows: HomeFixture[];
  sports: { id: string; name: string; nameEn: string | null }[];
  universities: { code: string; short: string; shortEn: string }[];
}) {
  const { t, day: fmtDay, num } = useLocale();
  const [status, setStatus] = useState<FixtureStatus | "ALL">("ALL");
  const [sportId, setSportId] = useState("ALL");
  const [uni, setUni] = useState("ALL");
  const [venue, setVenue] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    const on = (e: Event) => {
      const f = (e as CustomEvent<ScheduleFilter>).detail;
      setStatus("ALL");
      setUni("ALL");
      setSportId(f.sportId ?? "ALL");
      setVenue(f.venue ?? null);
    };
    window.addEventListener(SCHEDULE_FILTER_EVENT, on);
    return () => window.removeEventListener(SCHEDULE_FILTER_EVENT, on);
  }, []);

  const shown = rows.filter(
    (r) =>
      (status === "ALL" || r.status === status) &&
      (sportId === "ALL" || r.sportId === sportId) &&
      (!venue || r.venueName === venue) &&
      (uni === "ALL" || r.home?.code === uni || r.away?.code === uni || r.ranking.some((p) => p.team.code === uni)),
  );
  const filtered = status !== "ALL" || sportId !== "ALL" || uni !== "ALL" || venue;
  const clear = () => {
    setStatus("ALL");
    setSportId("ALL");
    setUni("ALL");
    setVenue(null);
  };

  return (
    <section id="schedule" tabIndex={-1} aria-labelledby="schedule-heading" className="scroll-mt-20 border-b border-border bg-muted text-foreground">
      <div id="live" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <h2 id="schedule-heading" className="text-2xl font-bold sm:text-3xl">{t("ตารางการแข่งขัน", "Match schedule")}</h2>
          <DemoBadge />
        </div>
        <div className="mt-3 flex flex-col gap-2 lg:mt-5 lg:flex-row lg:items-center lg:justify-between">
          <div role="group" aria-label={t("สถานะการแข่งขัน", "Match status")} className="flex flex-wrap items-center gap-x-1">
            {STATUS_TABS.map(([v, th, en]) => (
              <button key={v} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}
                className={`min-h-11 rounded-md px-2.5 text-sm font-medium sm:px-4 ${status === v ? "bg-primary text-primary-foreground dark:bg-primary dark:text-primary-foreground" : "text-foreground hover:bg-muted dark:text-muted-foreground dark:hover:bg-muted"}`}>
                {t(th, en)}
              </button>
            ))}
          </div>
          <div className="grid min-w-0 grid-cols-2 gap-2">
            <select id="schedule-sport-filter" aria-label={t("ทุกชนิดกีฬา", "All Sports")} className={SELECT} value={sportId} onChange={(e) => setSportId(e.target.value)}>
              <option value="ALL">{t("ทุกชนิดกีฬา", "All Sports")}</option>
              {sports.map((s) => <option key={s.id} value={s.id}>{t(s.name, s.nameEn || s.name)}</option>)}
            </select>
            <select id="schedule-uni-filter" aria-label={t("ทุกมหาวิทยาลัย", "All universities")} className={SELECT} value={uni} onChange={(e) => setUni(e.target.value)}>
              <option value="ALL">{t("ทุกมหาวิทยาลัย", "All universities")}</option>
              {universities.map((u) => <option key={u.code} value={u.code}>{u.code} · {t(u.short, u.shortEn)}</option>)}
            </select>
          </div>
        </div>
        {venue && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 text-sm">
            <span>{t("กำลังกรองตามสนาม:", "Filtered by venue:")} {venue}</span>
            <button type="button" className="min-h-11 font-medium text-primary underline underline-offset-4" onClick={() => setVenue(null)}>{t("ล้างตัวกรองสนาม", "Clear venue filter")}</button>
          </div>
        )}
        <div className="mt-3 flex min-h-9 items-center justify-between gap-2 text-xs text-muted-foreground">
          <span role="status">{day ? `${fmtDay(day)} · ${num(shown.length)} ${t("รายการ", "shown")}` : t("ยังไม่มีตารางแข่งขัน", "No fixtures scheduled yet")}</span>
          {filtered && <button type="button" className="min-h-11 rounded-sm font-medium hover:underline" onClick={clear}>{t("ล้างตัวกรอง", "Reset Filters")}</button>}
        </div>
        <div>
          {shown.length ? (
            <ul className="divide-y divide-border border-y border-border bg-card dark:bg-muted">
              {shown.slice(0, limit).map((r) => <Row key={r.id} r={r} />)}
            </ul>
          ) : (
            <p className="border-y border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground dark:bg-muted">{t("ไม่พบรายการแข่งขันตามเงื่อนไขที่เลือก", "No matches found for the current filters")}</p>
          )}
          {shown.length > limit && (
            <div className="mt-3 text-center">
              <button type="button" className="min-h-11 rounded-md px-4 text-sm font-semibold text-primary hover:underline" onClick={() => setLimit((n) => n + PAGE)}>
                {t("แสดงเพิ่ม", "Show more")} ({num(shown.length - limit)})
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
