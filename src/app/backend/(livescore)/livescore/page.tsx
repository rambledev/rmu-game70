import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ListOrdered, Radio, Search, Tv } from "lucide-react";
import { requireScorer } from "@/lib/auth";
import { createLogger } from "@/lib/logger";
import { isRankingType } from "@/lib/competition/scoring";
import { knockoutRoundName } from "@/lib/competition/bracket";
import { formatThaiDate, MATCH_STATUS_LABEL } from "@/lib/labels";
import { getScorerEvent, listScorerEvents } from "@/services/livescore.service";
import { MatchSide } from "@/features/competition/MatchSide";
import { ScoreLine } from "@/features/livescore/ScoreLine";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";
import styles from "./picker.module.css";

export const metadata: Metadata = { title: "บันทึกผลการแข่งขัน" };

const log = createLogger("LivescoreHomePage");
const SPORT_ICON: Record<string, string> = {
  SP001: "⚽", SP002: "⚽", SP003: "🏐", SP004: "🏀", SP005: "🏸", SP006: "🏐", SP007: "⚽", SP008: "🎾", SP009: "🏓", SP010: "🥎", SP011: "♟️",
  SP012: "⚫", SP013: "🎮", SP014: "⛳", SP015: "🎱", SP016: "💃", SP017: "🎯", SP018: "🏀", SP019: "🎤", SP020: "🎺", SP021: "📣",
};
const statusBadge = (s: keyof typeof MATCH_STATUS_LABEL) => `badge ${s === "FINISHED" ? "badge-success" : s === "LIVE" ? "badge-gold" : s === "CANCELLED" ? "badge-danger" : ""}`;

type SP = Promise<{ sport?: string; event?: string; uni?: string; round?: string; time?: string }>;

const slotKey = (d: Date) => d.toISOString().slice(0, 16);
const slotLabel = (d: Date) => d.toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " น.";

/** Scorer home: pick sport → event → match, then open that sport's scoring console. */
export default async function LivescoreHomePage({ searchParams }: { searchParams: SP }) {
  const user = await requireScorer();
  const q = await searchParams;
  log.start("render", { userId: user.id, ...q });
  const sports = await listScorerEvents(user);

  // Auto-pick when there is only one option, so the scorer skips needless clicks.
  const sport = sports.find((s) => s.id === q.sport || s.events.some((e) => e.id === q.event)) ?? (sports.length === 1 ? sports[0] : undefined);
  const event = sport?.events.find((e) => e.id === q.event) ?? (sport?.events.length === 1 ? sport.events[0] : undefined);
  const detail = event?.competition?.confirmedAt ? await getScorerEvent(user, event.id) : null;
  const allStages = detail?.competition?.stages ?? [];

  // Filter options come from the whole programme; the filters then narrow the fixture list.
  const allMatches = allStages.flatMap((st) => st.matches.map((m) => ({ st, m })));
  const uniOptions = [...new Map(allMatches.flatMap(({ m }) => [m.homeEntry, m.awayEntry]).filter((e) => e !== null).map((e) => [e.university.code, e.university])).values()].sort((a, b) => a.code.localeCompare(b.code));
  const roundLabel = (st: (typeof allStages)[number], r: number) => `${st.name} · ${st.kind === "KNOCKOUT" ? knockoutRoundName(st.matches.filter((m) => m.round === r).length) : `นัดที่ ${r}`}`;
  const roundOptions = allStages.flatMap((st) => [...new Set(st.matches.map((m) => m.round))].map((r) => ({ value: `${st.id}:${r}`, label: roundLabel(st, r) })));
  const timeOptions = [...new Map(allMatches.filter(({ m }) => m.scheduledAt).map(({ m }) => [slotKey(m.scheduledAt!), m.scheduledAt!])).entries()].sort(([a], [b]) => a.localeCompare(b));
  const f = { uni: uniOptions.some((u) => u.code === q.uni) ? q.uni : undefined, round: roundOptions.some((o) => o.value === q.round) ? q.round : undefined, time: timeOptions.some(([k]) => k === q.time) ? q.time : undefined };
  const filtering = Boolean(f.uni || f.round || f.time);
  const keep = (st: (typeof allStages)[number], m: (typeof allStages)[number]["matches"][number]) =>
    (!f.uni || m.homeEntry?.university.code === f.uni || m.awayEntry?.university.code === f.uni) &&
    (!f.round || f.round === `${st.id}:${m.round}`) &&
    (!f.time || (m.scheduledAt !== null && slotKey(m.scheduledAt) === f.time));
  const stages = filtering ? allStages.map((st) => ({ ...st, matches: st.matches.filter((m) => keep(st, m)) })).filter((st) => st.matches.length > 0) : allStages;
  const found = stages.reduce((n, st) => n + st.matches.length, 0);
  log.end("render", { sports: sports.length, sport: sport?.code, event: event?.id, stages: stages.length });

  const step = !sport ? 1 : !event ? 2 : 3;
  const STEPS = ["เลือกชนิดกีฬา", "เลือกรายการ", "เลือกคู่แข่งขัน"];

  return (
    <>
      <PageHeader
        homeHref="/backend/livescore"
        title="บันทึกผลการแข่งขัน"
        description="เลือกชนิดกีฬา รายการ และคู่ที่จะบันทึกสกอร์"
        breadcrumbs={[{ label: "บันทึกผลการแข่งขัน" }]}
        actions={
          <Link href="/backend/live" className="btn" target="_blank">
            <Tv size={16} /> เปิดหน้าผลการแข่งขันสด
          </Link>
        }
      />

      {sports.length === 0 ? (
        <section className="card">
          <EmptyState icon={<Radio size={30} />} title="ยังไม่มีรายการที่รับผิดชอบ" description="กรุณาติดต่อผู้ดูแลระบบเพื่อกำหนดชนิดกีฬา/รายการที่ท่านบันทึกผลได้" />
        </section>
      ) : (
        <div className="stack" style={{ gap: 16 }}>
          <ol className={styles.steps} aria-label="ขั้นตอน">
            {STEPS.map((label, i) => (
              <li key={label} className={`${styles.step} ${step === i + 1 ? styles.stepOn : ""}`} aria-current={step === i + 1 ? "step" : undefined}>
                <span className={styles.stepNum}>{i + 1}</span> {label}
              </li>
            ))}
          </ol>

          <section className="card">
            <div className="card-header">
              <h2>1. ชนิดกีฬา</h2>
            </div>
            <div className="card-body">
              <div className={styles.tiles}>
                {sports.map((s) => (
                  <Link key={s.id} href={`/backend/livescore?sport=${s.id}`} className={`${styles.tile} ${s.id === sport?.id ? styles.tileOn : ""}`} aria-current={s.id === sport?.id}>
                    <span className={styles.tileIcon} aria-hidden="true">{SPORT_ICON[s.code] ?? "🏅"}</span>
                    <span className={styles.tileTitle}>{s.nameTh}</span>
                    <span className={styles.tileSub}>{s.events.length} รายการ</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {sport && (
            <section className="card">
              <div className="card-header">
                <h2>2. รายการ — {sport.nameTh}</h2>
              </div>
              <div className="card-body">
                <div className={styles.tiles}>
                  {sport.events.map((ev) => {
                    const c = ev.competition;
                    const total = c?._count.matches ?? 0;
                    const live = c?.matches.filter((m) => m.status === "LIVE").length ?? 0;
                    const done = c?.matches.filter((m) => m.status === "FINISHED").length ?? 0;
                    return (
                      <Link key={ev.id} href={`/backend/livescore?sport=${sport.id}&event=${ev.id}`} className={`${styles.tile} ${ev.id === event?.id ? styles.tileOn : ""}`} aria-current={ev.id === event?.id}>
                        <span className={styles.tileTitle}>{ev.nameTh}</span>
                        {!c?.confirmedAt ? (
                          <span className={styles.tileSub}>ยังไม่มีโปรแกรมการแข่งขัน</span>
                        ) : (
                          <span className={styles.tileSub}>
                            {live > 0 && <span className="badge badge-gold">● กำลังแข่ง {live}</span>} จบแล้ว {done}/{total} คู่
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {sport && event && (
            <section className="card">
              <div className="card-header">
                <h2>
                  3. คู่แข่งขัน — {sport.nameTh} {event.nameTh}
                </h2>
              </div>
              <div className="card-body">
                {allMatches.length > 0 && (
                  <form action="/backend/livescore" className={styles.filters} aria-label="ค้นหาคู่แข่งขัน">
                    <input type="hidden" name="sport" value={sport.id} />
                    <input type="hidden" name="event" value={event.id} />
                    <label className="field">
                      <span className="field-label">มหาวิทยาลัย</span>
                      <select name="uni" className="input" defaultValue={f.uni ?? ""}>
                        <option value="">ทุกมหาวิทยาลัย</option>
                        {uniOptions.map((u) => <option key={u.code} value={u.code}>{u.shortName} — {u.nameTh}</option>)}
                      </select>
                    </label>
                    <label className="field">
                      <span className="field-label">รอบการแข่งขัน</span>
                      <select name="round" className="input" defaultValue={f.round ?? ""}>
                        <option value="">ทุกรอบ</option>
                        {roundOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </label>
                    <label className="field">
                      <span className="field-label">เวลาแข่งขัน</span>
                      <select name="time" className="input" defaultValue={f.time ?? ""}>
                        <option value="">ทุกเวลา</option>
                        {timeOptions.map(([k, d]) => <option key={k} value={k}>{slotLabel(d)}</option>)}
                      </select>
                    </label>
                    <div className="row" style={{ gap: 6, alignSelf: "end" }}>
                      <button type="submit" className="btn btn-primary"><Search size={16} /> ค้นหา</button>
                      {filtering && <Link href={`/backend/livescore?sport=${sport.id}&event=${event.id}`} className="btn">ล้างตัวกรอง</Link>}
                    </div>
                  </form>
                )}
                {filtering && <p className="small muted" role="status">พบ {found} คู่</p>}
                {stages.length === 0 ? (
                  filtering ? (
                    <EmptyState title="ไม่พบคู่แข่งขันตามเงื่อนไข" description="ลองเปลี่ยนหรือล้างตัวกรอง" />
                  ) : (
                    <EmptyState title="ยังไม่มีโปรแกรมการแข่งขัน" description="ผู้ดูแลระบบต้องจัดตารางและบันทึกโปรแกรมการแข่งขันของรายการนี้ก่อน" />
                  )
                ) : (
                  <div className="stack" style={{ gap: 18 }}>
                    {stages.map((st) => {
                      const ranking = st.matches.length === 0 && (st.kind === "RANKING" || isRankingType(event.scoringType) || st._count.participants > 0);
                      const rounds = [...new Set(st.matches.map((m) => m.round))];
                      return (
                        <div key={st.id}>
                          <h3 style={{ margin: "0 0 6px" }}>{st.name}</h3>
                          {ranking ? (
                            <Link href={`/backend/livescore/stage/${st.id}`} className="btn btn-sm btn-primary">
                              <ListOrdered size={14} /> บันทึกผลจัดอันดับ
                            </Link>
                          ) : st.matches.length === 0 ? (
                            <p className="small muted">ยังไม่มีคู่การแข่งขัน</p>
                          ) : (
                            rounds.map((r) => {
                              const ms = st.matches.filter((m) => m.round === r);
                              return (
                                <div key={r}>
                                  <div className={styles.round}>{roundLabel(allStages.find((x) => x.id === st.id)!, r).split(" · ")[1]}</div>
                                  <div className={styles.matches}>
                                    {ms.map((m) => {
                                      const ready = Boolean(m.homeEntry && m.awayEntry) && m.status !== "CANCELLED";
                                      const body = (
                                        <>
                                          <span className={styles.matchNo}>#{m.matchNo}</span>
                                          <span>
                                            <span className={styles.teams}>
                                              <MatchSide code={m.homeSlot?.code} team={m.homeEntry} label={m.homeLabel} />
                                              {m.status === "SCHEDULED" ? <span className="muted">vs</span> : <ScoreLine type={event.scoringType} home={m.homeScore} away={m.awayScore} detail={null} />}
                                              <MatchSide code={m.awaySlot?.code} team={m.awayEntry} label={m.awayLabel} />
                                            </span>
                                            <span className={styles.meta}>
                                              {[m.scheduledAt ? formatThaiDate(m.scheduledAt, true) : "ยังไม่กำหนดเวลา", m.venue].filter(Boolean).join(" · ")}
                                            </span>
                                          </span>
                                          <span className="row" style={{ gap: 8 }}>
                                            <span className={statusBadge(m.status)}>{MATCH_STATUS_LABEL[m.status]}</span>
                                            {ready ? (
                                              <span className={`btn btn-sm ${m.status === "FINISHED" ? "" : "btn-primary"}`}>
                                                {m.status === "SCHEDULED" ? "เริ่มบันทึก" : m.status === "LIVE" ? "บันทึกต่อ" : "ดูผล"} <ChevronRight size={14} />
                                              </span>
                                            ) : (
                                              <span className="small muted">รอทราบทีม</span>
                                            )}
                                          </span>
                                        </>
                                      );
                                      return ready ? (
                                        <Link key={m.id} href={`/backend/livescore/match/${m.id}`} className={styles.match}>
                                          {body}
                                        </Link>
                                      ) : (
                                        <div key={m.id} className={`${styles.match} ${styles.matchOff}`}>
                                          {body}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
