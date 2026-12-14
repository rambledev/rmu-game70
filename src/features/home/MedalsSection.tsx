"use client";

import { Fragment, useState } from "react";
import { ChartColumn, ChevronDown, Search, Table2 } from "lucide-react";
import { DemoBadge, UniBadge } from "./DemoBadge";
import { medalTable, type MedalKind } from "@/lib/medals";
import { useLocale } from "./i18n";

export interface MedalUni { id: string; nameTh: string; nameEn: string; code: string; short: string; shortEn: string; province: string; provinceEn: string; primary: string; secondary: string; host: boolean }

const TOGGLE = "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors duration-150";
const ON = "bg-card text-foreground shadow-xs dark:bg-muted dark:text-foreground";
const OFF = "text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-white";

export function MedalsSection({ universities, medals, sports }: {
  universities: MedalUni[];
  medals: { universityId: string; medal: MedalKind; sportId: string }[];
  sports: { id: string; name: string; nameEn: string | null }[];
}) {
  const { t } = useLocale();
  const [view, setView] = useState<"table" | "chart">("table");
  const [q, setQ] = useState("");
  const [sportId, setSportId] = useState("ALL");
  const [openRow, setOpenRow] = useState<string | null>(null);

  const all = medalTable(universities, sportId === "ALL" ? medals : medals.filter((m) => m.sportId === sportId));
  const needle = q.trim().toLowerCase();
  const rows = needle ? all.filter(({ university: u }) => [u.nameTh, u.nameEn, u.code, u.short, u.shortEn, u.province, u.provinceEn].some((t) => t.toLowerCase().includes(needle))) : all;
  const max = Math.max(1, ...all.map((r) => r.total));

  return (
    <section id="medals" className="scroll-mt-20 border-b border-border/80 bg-background py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div><h2 className="mt-1 text-2xl font-bold sm:text-3xl">{t("ตารางสรุปเหรียญรางวัล", "Medal Standings Analytics")}</h2></div>
            </div>
            <DemoBadge />
            <p className="mt-2 text-base text-muted-foreground">{t("เรียงอันดับตามเหรียญทอง เงิน และทองแดง", "Ranked by gold, then silver and bronze medals.")}</p>
          </div>
          <div role="group" aria-label={t("รูปแบบการแสดงผลเหรียญรางวัล", "Medal display view")} className="inline-flex self-start rounded-xl bg-muted/70 p-1 lg:self-auto dark:bg-muted">
            <button type="button" aria-pressed={view === "table"} className={`${TOGGLE} ${view === "table" ? ON : OFF}`} onClick={() => setView("table")}>
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" /><span>{t("ตาราง", "Table")}</span>
            </button>
            <button type="button" aria-pressed={view === "chart"} className={`${TOGGLE} ${view === "chart" ? ON : OFF}`} onClick={() => setView("chart")}>
              <ChartColumn className="h-3.5 w-3.5" aria-hidden="true" /><span>{t("กราฟเปรียบเทียบ", "Chart")}</span>
            </button>
          </div>
        </div>
        <div className="mt-5 grid gap-2 min-[380px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:max-w-xl">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="medal-search-input" className="sr-only">{t("ค้นหาชื่อ ตัวย่อ หรือจังหวัด", "Name, code or province")}</label>
            <input id="medal-search-input" type="search" placeholder={t("ค้นหาชื่อ ตัวย่อ หรือจังหวัด", "Name, code or province")} value={q} onChange={(e) => setQ(e.target.value)}
              className="h-10 w-full rounded-xl border border-border bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-border dark:bg-muted" />
          </div>
          <div>
            <label htmlFor="medal-sport-select" className="sr-only">{t("รวมทุกชนิดกีฬา", "All Sports Combined")}</label>
            <select id="medal-sport-select" value={sportId} onChange={(e) => setSportId(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-background px-3.5 text-sm font-medium text-foreground dark:bg-muted">
              <option value="ALL">{t("รวมทุกชนิดกีฬา", "All Sports Combined")}</option>
              {sports.map((s) => <option key={s.id} value={s.id}>{t(s.name, s.nameEn || s.name)}</option>)}
            </select>
          </div>
        </div>

        {view === "table" ? (
          <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card dark:bg-muted">
            <table className="w-full table-fixed border-collapse text-left text-sm tabular-nums">
              <caption className="sr-only">{t("ตารางสรุปเหรียญรางวัล", "Medal Standings Analytics")}</caption>
              <colgroup>
                <col className="w-[13%] sm:w-[8%]" />
                <col />
                <col span={4} className="w-[13%] sm:w-[10%]" />
              </colgroup>
              <thead className="border-b border-border bg-muted text-center text-xs text-muted-foreground dark:text-foreground">
                <tr>
                  <th scope="col" className="py-3">{t("อันดับ", "Rank")}</th>
                  <th scope="col" className="text-left">{t("มหาวิทยาลัย", "University")}</th>
                  <th scope="col">{t("ทอง", "Gold")}</th>
                  <th scope="col">{t("เงิน", "Silver")}</th>
                  <th scope="col">{t("ทองแดง", "Bronze")}</th>
                  <th scope="col">{t("รวม", "Total")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-foreground">
                {rows.map(({ university: u, gold, silver, bronze, total, rank }) => (
                  <Fragment key={u.id}>
                    <tr className={rank === 1 && total > 0 ? "bg-amber-50/70 dark:bg-amber-900/15" : undefined}>
                      <td className="text-center font-semibold">{rank}</td>
                      <th scope="row" className="text-left font-medium">
                        <button type="button" className="flex min-h-11 w-full items-center gap-1 text-left font-semibold text-primary sm:hidden" aria-expanded={openRow === u.id} aria-controls={`medal-detail-${u.code}`} aria-label={`${u.code} · ${t(u.nameTh, u.nameEn)}`} onClick={() => setOpenRow(openRow === u.id ? null : u.id)}>
                          {u.code}
                          <ChevronDown className="size-3 shrink-0" aria-hidden="true" />
                        </button>
                        <div className="hidden items-center gap-3 py-2.5 sm:flex">
                          <UniBadge code={u.code} primary={u.primary} secondary={u.secondary} />
                          <div>
                            <div className="font-semibold">{t(u.nameTh, u.nameEn)}</div>
                            <div className="text-xs text-muted-foreground">{[u.code, t(u.province, u.provinceEn), u.host ? t("เจ้าภาพ", "Host") : null].filter(Boolean).join(" · ")}</div>
                          </div>
                        </div>
                      </th>
                      <td className="text-center">{gold}</td>
                      <td className="text-center">{silver}</td>
                      <td className="text-center">{bronze}</td>
                      <td className="text-center font-bold text-slate-950 dark:text-foreground">{total}</td>
                    </tr>
                    <tr id={`medal-detail-${u.code}`} hidden={openRow !== u.id} className="bg-muted sm:hidden dark:bg-muted/60">
                      <td colSpan={6} className="px-4 py-2.5">
                        <p className="font-semibold">{t(u.nameTh, u.nameEn)}</p>
                        <p className="text-xs">{[t(u.province, u.provinceEn), u.host ? t("เจ้าภาพ", "Host") : null].filter(Boolean).join(" · ")}</p>
                      </td>
                    </tr>
                  </Fragment>
                ))}
                {!rows.length && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">{t("ไม่พบมหาวิทยาลัยที่ตรงกับคำค้นหา", "No university matches your search query")}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-border bg-card p-6 dark:bg-muted">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <p className="text-sm font-medium text-muted-foreground">{t("สัดส่วนเหรียญรางวัลเปรียบเทียบรายสถาบัน (ทอง · เงิน · ทองแดง)", "Proportional medal distribution by university (Gold · Silver · Bronze)")}</p>
              <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />{t("ทอง", "Gold")}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-slate-400" aria-hidden="true" />{t("เงิน", "Silver")}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-amber-700" aria-hidden="true" />{t("ทองแดง", "Bronze")}</span>
              </div>
            </div>
            <div className="space-y-4">
              {rows.map(({ university: u, gold, silver, bronze, total, rank }) => (
                <div key={u.id} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12 sm:gap-4">
                  <div className="flex items-center gap-2.5 sm:col-span-4">
                    <span className="w-6 font-mono text-xs font-bold text-muted-foreground tabular-nums">#{rank}</span>
                    <UniBadge code={u.code} primary={u.primary} secondary={u.secondary} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{t(u.short, u.shortEn)}</p>
                      <p className="font-mono text-[11px] text-muted-foreground tabular-nums">{gold}G · {silver}S · {bronze}B</p>
                    </div>
                  </div>
                  <div className="sm:col-span-7">
                    <div className="flex h-6 w-full overflow-hidden rounded-lg bg-muted">
                      <div className="h-full bg-amber-500 transition-all duration-300" title={`${t("ทอง", "Gold")}: ${gold}`} style={{ width: `${(gold / max) * 100}%` }} />
                      <div className="h-full bg-slate-400 transition-all duration-300" title={`${t("เงิน", "Silver")}: ${silver}`} style={{ width: `${(silver / max) * 100}%` }} />
                      <div className="h-full bg-amber-700 transition-all duration-300" title={`${t("ทองแดง", "Bronze")}: ${bronze}`} style={{ width: `${(bronze / max) * 100}%` }} />
                    </div>
                  </div>
                  <div className="text-right font-mono text-sm font-bold text-foreground tabular-nums sm:col-span-1">{total}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
