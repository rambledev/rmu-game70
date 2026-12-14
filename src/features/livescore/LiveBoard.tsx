import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, MonitorPlay, Navigation } from "lucide-react";
import { z } from "zod";
import { formatScore, setText, type ScoreDetail } from "@/lib/competition/scoring";
import { formatThaiDate } from "@/lib/labels";
import { directionsUrl, findVenue, type VenuePin } from "@/lib/geo";
import { streamPlatform } from "@/lib/stream";
import { getLiveTable, todayInBangkok } from "@/services/live.service";
import { EventIcon } from "@/features/livescore/EventIcon";
import { LiveClock } from "@/features/livescore/LiveClock";
import styles from "@/features/livescore/LiveTable.module.css";

/** Dropdown buttons: watch the stream, and navigate to the saved venue (Google Maps). */
function MatchLinks({ venue, venues, sportId, streamUrl }: { venue: string | null; venues: VenuePin[]; sportId: string; streamUrl: string | null }) {
  const v = findVenue(venue, venues, sportId);
  const href = v && directionsUrl(v);
  if (!href && !streamUrl) return null;
  return (
    <div className="row" style={{ justifyContent: "center", gap: 8, marginTop: 8 }}>
      <StreamLink url={streamUrl} full />
      {href && <a href={href} target="_blank" rel="noreferrer" className="btn btn-sm" aria-label={`นำทางไป ${v!.name} ด้วย Google Maps`}>
        <Navigation size={14} /> นำทางไปสนาม (Google Maps)
      </a>}
    </div>
  );
}

/** Live-stream link: a small icon in the row, or a full button in the dropdown. */
function StreamLink({ url, full }: { url: string | null; full?: boolean }) {
  if (!url) return null;
  const p = streamPlatform(url);
  const label = `ดูถ่ายทอดสดทาง ${p.label}`;
  return full ? (
    <a href={url} target="_blank" rel="noreferrer" className="btn btn-sm" style={{ color: p.color, borderColor: p.color }} aria-label={label}>
      <MonitorPlay size={14} /> ดูถ่ายทอดสด ({p.label})
    </a>
  ) : (
    <a href={url} target="_blank" rel="noreferrer" title={label} aria-label={label} style={{ color: p.color, display: "inline-flex", marginTop: 2 }}>
      <MonitorPlay size={16} />
    </a>
  );
}

type Params = Record<string, string | string[] | undefined>;

const shiftDay = (date: string, d: number) => new Date(new Date(`${date}T12:00:00+07:00`).getTime() + d * 86_400_000 + 7 * 3_600_000).toISOString().slice(0, 10);
const hhmm = (d: Date | null) => (d ? new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(11, 16) : "-");
const dayMonth = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
/** In the all-days view the time cell also needs the day. */
const DayLine = ({ at }: { at: Date | null }) => (at ? <small style={{ display: "block", fontSize: "0.72rem" }}>{dayMonth.format(at)}</small> : null);

/**
 * The /live fixtures table (filters + event groups). basePath keeps the filter links on the calling page;
 * streamFirst puts fixtures with a live-stream link first, by time.
 */
export async function LiveBoard({ params: raw, basePath, streamFirst = false }: { params: Params; basePath: string; streamFirst?: boolean }) {
  const pick = (k: string) => (typeof raw[k] === "string" && raw[k] ? (raw[k] as string) : undefined);
  const today = todayInBangkok();
  // No date → "ทั้งหมด": every fixture of every sport/event.
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined).parse(pick("date"));
  const sportId = z.uuid().optional().catch(undefined).parse(pick("sport"));
  const liveOnly = pick("live") === "1";
  const { groups, sports, liveCount, venues } = await getLiveTable(liveOnly ? null : (date ?? null), { sportId, liveOnly, streamFirst });
  const href = (p: { date?: string | null; sport?: string | null; live?: boolean }) => {
    const q = new URLSearchParams();
    const d = p.date === undefined ? date : p.date;
    if (d) q.set("date", d);
    const sp = p.sport === undefined ? sportId : p.sport;
    if (sp) q.set("sport", sp);
    if (p.live ?? liveOnly) q.set("live", "1");
    return `${basePath}${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <div className="row-between" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 6 }}>
          <Link href={href({ live: false, date: null })} className={`btn btn-sm ${!liveOnly && !date ? "btn-primary" : ""}`}>ทั้งหมด</Link>
          <Link href={href({ live: true })} className={`btn btn-sm ${liveOnly ? "btn-danger" : ""}`}>● LIVE {liveCount > 0 ? `(${liveCount})` : ""}</Link>
        </div>
        {!liveOnly && !date && (
          <Link href={href({ date: today })} className="btn btn-sm">ดูรายวัน</Link>
        )}
        {!liveOnly && date && (
          <nav className="row" style={{ gap: 6 }} aria-label="เลือกวัน">
            <Link href={href({ date: shiftDay(date, -1) })} className="btn btn-sm" aria-label="วันก่อนหน้า"><ChevronLeft size={16} /></Link>
            <strong style={{ minWidth: 150, textAlign: "center" }}>{date === today ? "วันนี้ · " : ""}{formatThaiDate(`${date}T12:00:00+07:00`)}</strong>
            <Link href={href({ date: shiftDay(date, 1) })} className="btn btn-sm" aria-label="วันถัดไป"><ChevronRight size={16} /></Link>
            {date !== today && <Link href={href({ date: today })} className="btn btn-sm">วันนี้</Link>}
            <Link href={href({ date: null })} className="btn btn-sm">ทุกวัน</Link>
          </nav>
        )}
      </div>

      {sports.length > 0 && (
        <nav className="chip-list" aria-label="กรองตามชนิดกีฬา">
          <Link href={href({ sport: null })} className={`chip ${!sportId ? "badge-primary" : ""}`}>ทุกชนิดกีฬา</Link>
          {sports.map((s) => (
            <Link key={s.id} href={href({ sport: s.id })} className={`chip ${sportId === s.id ? "badge-primary" : ""}`}>{s.nameTh}</Link>
          ))}
        </nav>
      )}

      {groups.length === 0 ? (
        <section className="card card-pad" style={{ textAlign: "center", padding: 40 }}>
          <p className="muted">{liveOnly ? "ขณะนี้ไม่มีการแข่งขัน" : date ? "ไม่มีโปรแกรมการแข่งขันในวันนี้" : "ยังไม่มีโปรแกรมการแข่งขัน"}</p>
        </section>
      ) : (
        <div className="stack" style={{ gap: 14 }}>
          {groups.map(({ event: ev, rules, matches, stages }) => (
            <section key={ev.id} className={styles.group}>
              <div className={styles.groupHead}>
                <Link href={`/backend/live/${ev.id}`}>{ev.sport.nameTh} · {ev.nameTh}</Link>
                <Link href={`/backend/live/${ev.id}`} className="small" style={{ fontWeight: 500 }}>ตารางคะแนน ›</Link>
              </div>
              {matches.map((m) => {
                const t = ev.scoringType;
                const d = (m.scoreDetail ?? null) as ScoreDetail | null;
                const live = m.status === "LIVE";
                const winH = m.status === "FINISHED" && m.winnerEntryId && m.winnerEntryId === m.homeEntry?.id;
                const winA = m.status === "FINISHED" && m.winnerEntryId && m.winnerEntryId === m.awayEntry?.id;
                const name = (team: typeof m.homeEntry, label: string | null, code: string | undefined) => team?.university.shortName ?? label ?? code ?? "รอผล";
                return (
                  <details key={m.id} className={styles.row}>
                    <summary aria-label={`${name(m.homeEntry, m.homeLabel, m.homeSlot?.code)} พบ ${name(m.awayEntry, m.awayLabel, m.awaySlot?.code)} ดูรายละเอียด`}>
                      <span className={`${styles.time} ${live ? styles.live : ""}`}>
                        {live ? <LiveClock period={d?.period ?? null} startedAt={m.periodStartedAt?.toISOString() ?? null} rules={rules} /> : m.status === "FINISHED" ? "จบ" : m.status === "CANCELLED" ? "ยกเลิก" : hhmm(m.scheduledAt)}
                        {!date && <DayLine at={m.scheduledAt} />}
                        <StreamLink url={m.streamUrl} />
                      </span>
                      <span className={`${styles.home} ${winH ? styles.winner : ""}`} title={m.homeEntry?.university.nameTh}>
                        {m.events.filter((e) => e.side === "HOME" && e.type === "RED_CARD").map((e) => <EventIcon key={e.id} type="RED_CARD" />)} {name(m.homeEntry, m.homeLabel, m.homeSlot?.code)}
                      </span>
                      <span className={`${styles.score} ${live ? styles.scoreLive : ""}`}>
                        {m.status === "SCHEDULED" ? "-" : `${formatScore(t, m.homeScore)} - ${formatScore(t, m.awayScore)}`}
                        {d?.walkover && <small> W.O.</small>}
                      </span>
                      <span className={`${styles.away} ${winA ? styles.winner : ""}`} title={m.awayEntry?.university.nameTh}>
                        {name(m.awayEntry, m.awayLabel, m.awaySlot?.code)} {m.events.filter((e) => e.side === "AWAY" && e.type === "RED_CARD").map((e) => <EventIcon key={e.id} type="RED_CARD" />)}
                      </span>
                      <ChevronDown size={18} className={styles.chev} aria-hidden="true" />
                    </summary>
                    <div className={styles.detail}>
                      {m.events.length > 0 && (
                        <div className={styles.timeline}>
                          {m.events.map((e) => (
                            <div key={e.id} className={styles.tl}>
                              <span className={styles.tlHome}>{e.side === "HOME" && <>{e.player ?? m.homeEntry?.university.shortName} <EventIcon type={e.type} /></>}</span>
                              <span className={styles.tlMin}>{e.minute !== null ? `${e.minute}'` : ""}</span>
                              <span className={styles.tlAway}>{e.side === "AWAY" && <><EventIcon type={e.type} /> {e.player ?? m.awayEntry?.university.shortName}</>}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {d?.sets && d.sets.length > 0 && (
                        <div className="chip-list" style={{ justifyContent: "center" }}>
                          {d.sets.map((x, i) => <span key={i} className="chip mono">{t === "SETS" ? `เซต ${i + 1}` : ""} {setText(d, i, x)}</span>)}
                        </div>
                      )}
                      {d?.pens && <div style={{ textAlign: "center" }}>ดวลจุดโทษ <strong className="mono">{d.pens[0]} - {d.pens[1]}</strong></div>}
                      {d?.walkover && <div className={styles.meta} style={{ textAlign: "center" }}>ชนะบาย (W.O.) — คู่แข่งขันไม่มาแข่งขัน</div>}
                      {m.events.length === 0 && !d?.sets?.length && !d?.pens && !d?.walkover && <div className={styles.meta} style={{ textAlign: "center" }}>{m.status === "SCHEDULED" ? "ยังไม่เริ่มการแข่งขัน" : "ยังไม่มีเหตุการณ์ในเกม"}</div>}
                      <div className={styles.meta} style={{ textAlign: "center" }}>
                        {[m.stage.name, m.stage.kind === "GROUP" ? `นัดที่ ${m.round}` : null, `คู่ที่ ${m.matchNo}`, m.scheduledAt ? formatThaiDate(m.scheduledAt, true) : null, m.venue].filter(Boolean).join(" · ")}
                        {m.homeEntry && m.awayEntry && <> · {m.homeEntry.university.nameTh} พบ {m.awayEntry.university.nameTh}</>}
                      </div>
                      <MatchLinks venue={m.venue} venues={venues} sportId={ev.sport.id} streamUrl={m.streamUrl} />
                    </div>
                  </details>
                );
              })}
              {stages.map((st) => (
                <details key={st.id} className={styles.row}>
                  <summary aria-label={`${st.name} ดูอันดับ`}>
                    <span className={`${styles.time} ${st.status === "LIVE" ? styles.live : ""}`}>{st.status === "LIVE" ? "LIVE" : st.status === "FINISHED" ? "จบ" : hhmm(st.scheduledAt)}{!date && <DayLine at={st.scheduledAt} />}<StreamLink url={st.streamUrl} /></span>
                    <span className={styles.home}>{st.name}</span>
                    <span className={styles.score}>{st.participants[0]?.rank === 1 ? "อันดับ" : "-"}</span>
                    <span className={styles.away}>{st.participants[0]?.rank === 1 ? `1. ${st.participants[0].entry?.university.shortName}` : `${st.participants.length} ทีม`}</span>
                    <ChevronDown size={18} className={styles.chev} aria-hidden="true" />
                  </summary>
                  <div className={styles.detail}>
                    {st.participants.map((p) => (
                      <div key={p.id} className="row-between">
                        <span><strong className="mono">{p.rank ?? "-"}</strong> {p.entry?.university.shortName} <span className="cell-sub">{p.entry?.university.nameTh}</span></span>
                        <span className="mono">{p.score ?? "-"}</span>
                      </div>
                    ))}
                    <div className={styles.meta}>{[st.scheduledAt ? formatThaiDate(st.scheduledAt, true) : null, st.venue].filter(Boolean).join(" · ")}</div>
                    <MatchLinks venue={st.venue} venues={venues} sportId={ev.sport.id} streamUrl={st.streamUrl} />
                  </div>
                </details>
              ))}
            </section>
          ))}
        </div>
      )}
      <p className="small muted">แสดงคู่ที่กำหนดเวลาไว้ในวันที่เลือก และคู่ที่กำลังแข่งขันอยู่ทั้งหมด</p>
    </>
  );
}
