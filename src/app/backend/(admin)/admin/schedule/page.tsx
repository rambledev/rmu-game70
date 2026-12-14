import { listVenues } from "@/services/admin/venue.service";
import { VenueDatalist } from "@/features/competition/VenueDatalist";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CalendarDays, MapPin, Pencil, Radio } from "lucide-react";
import { matchDuration, resolveRules } from "@/lib/competition/match-rules";
import { autoScheduleAction, saveEventRulesAction, saveMatchScheduleAction } from "@/features/competition/actions";
import { EventRulesButton, MatchTimeButton } from "@/features/competition/ScheduleTools";
import { ScoreLine } from "@/features/livescore/ScoreLine";
import { requireAdmin } from "@/lib/auth";
import { knockoutRoundName } from "@/lib/competition/bracket";
import { COMPETITION_FORMAT_LABEL, EVENT_GENDER_LABEL, formatThaiDate, MATCH_STATUS_LABEL } from "@/lib/labels";
import { listConfirmedSchedules } from "@/services/admin/competition.service";
import { MatchSide } from "@/features/competition/MatchSide";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "ตารางแข่งขัน" };

export default async function SchedulePage() {
  await requireAdmin();
  const [sports, venues] = await Promise.all([listConfirmedSchedules(), listVenues()]);
  const eventCount = sports.reduce((n, s) => n + s.events.length, 0);

  return (
    <>
      <VenueDatalist venues={venues} />
      <PageHeader
        homeHref="/backend/admin"
        title="ตารางแข่งขัน"
        description={`โปรแกรมการแข่งขันที่บันทึกแล้ว ${eventCount} รายการ — เรียงตามชนิดกีฬาและรายการ`}
        breadcrumbs={[{ label: "ตารางแข่งขัน" }]}
      />
      {sports.length === 0 ? (
        <section className="card">
          <EmptyState
            icon={<CalendarDays size={30} />}
            title="ยังไม่มีโปรแกรมการแข่งขันที่บันทึก"
            description="จัดตารางและจับสลากที่เมนู “จัดตารางการแข่งขัน” แล้วกด “บันทึกการจับสลาก” โปรแกรมจะแสดงที่นี่"
          />
        </section>
      ) : (
        <div className="stack" style={{ gap: 20 }}>
          {sports.map((sport) => (
            <section key={sport.id} className="card">
              <div className="card-header" style={{ background: "var(--c-primary-50)", borderRadius: "var(--radius-lg) var(--radius-lg) 0 0" }}>
                <h2>{sport.nameTh}</h2>
                <span className="small muted">{sport.events.length} รายการ</span>
              </div>
              <div className="card-body stack" style={{ gap: 12 }}>
                {sport.events.map((ev) => {
                  const c = ev.competition!;
                  const rules = resolveRules(ev.sport.code, ev.matchRules);
                  const duration = matchDuration(ev.scoringType, rules);
                  const matchTotal = c.stages.reduce((n, st) => n + st.matches.length, 0);
                  return (
                    <details key={ev.id} style={{ border: "1px solid var(--c-border)", borderRadius: 12 }}>
                      <summary className="row-between" style={{ padding: "12px 16px", cursor: "pointer" }}>
                        <span className="row" style={{ gap: 10 }}>
                          <strong style={{ color: "var(--c-primary-800)" }}>{ev.nameTh}</strong>
                          <span className="cell-sub">{EVENT_GENDER_LABEL[ev.gender]}</span>
                          <span className="badge badge-primary">{COMPETITION_FORMAT_LABEL[c.format]}</span>
                        </span>
                        <span className="row small muted" style={{ gap: 10 }}>
                          {matchTotal > 0 ? `${matchTotal} คู่` : `${c.stages.reduce((n, st) => n + st.participants.length, 0)} ทีม`}
                          <Link href={`/backend/admin/competitions/${ev.id}`} className="btn btn-sm">
                            <Pencil size={13} /> จัดการ
                          </Link>
                        </span>
                      </summary>
                      <div className="stack" style={{ gap: 14, padding: "0 16px 16px" }}>
                        <div className="row" style={{ gap: 8 }}>
                          <EventRulesButton
                            scoringType={ev.scoringType}
                            rules={rules}
                            custom={ev.matchRules !== null}
                            rulesAction={saveEventRulesAction.bind(null, ev.id)}
                            autoAction={autoScheduleAction.bind(null, ev.id)}
                          />
                          <span className="small muted">เวลาแข่งต่อคู่ประมาณ {duration} นาที</span>
                        </div>
                        {c.stages.map((st) => {
                          const rounds = [...new Set(st.matches.map((m) => m.round))];
                          return (
                            <div key={st.id} className="stack" style={{ gap: 8 }}>
                              <div className="row" style={{ gap: 10 }}>
                                <strong>{st.name}</strong>
                                {st.scheduledAt && (
                                  <span className="row small muted" style={{ gap: 4 }}>
                                    <CalendarClock size={13} /> {formatThaiDate(st.scheduledAt, true)}
                                  </span>
                                )}
                                {st.venue && (
                                  <span className="row small muted" style={{ gap: 4 }}>
                                    <MapPin size={13} /> {st.venue}
                                  </span>
                                )}
                              </div>
                              {st.kind !== "KNOCKOUT" && st.participants.length > 0 && (
                                <div className="chip-list">
                                  {st.participants.map((p) => (
                                    <span key={p.id} className="chip" title={p.entry?.university.nameTh}>
                                      <strong className="mono">{p.code}</strong> {p.entry?.university.shortName ?? "-"}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {st.matches.length > 0 && (
                                <div className="table-wrap" style={{ border: "1px solid var(--c-border)", borderRadius: 10 }}>
                                  <table className="table table-stack">
                                    <thead>
                                      <tr>
                                        <th style={{ width: 64 }}>คู่ที่</th>
                                        <th>วันเวลา</th>
                                        <th>คู่แข่งขัน</th>
                                        <th>สนาม</th>
                                        <th>สถานะ / ผล</th>
                                        <th className="text-right">จัดการ</th>
                                      </tr>
                                    </thead>
                                    {rounds.map((r) => {
                                      const ms = st.matches.filter((m) => m.round === r);
                                      return (
                                        <tbody key={r}>
                                          <tr>
                                            <td colSpan={6} style={{ background: "var(--c-surface-2)", fontWeight: 700, color: "var(--c-primary-800)" }}>
                                              {st.kind === "KNOCKOUT" ? knockoutRoundName(ms.length) : `นัดที่ ${r}`}
                                            </td>
                                          </tr>
                                          {ms.map((m) => (
                                            <tr key={m.id}>
                                              <td data-label="คู่ที่" className="mono">
                                                {m.matchNo}
                                              </td>
                                              <td data-label="วันเวลา" className="small nowrap">
                                                {m.scheduledAt ? formatThaiDate(m.scheduledAt, true) : <span className="muted">ยังไม่กำหนด</span>}
                                              </td>
                                              <td data-label="คู่แข่งขัน">
                                                <span className="row" style={{ gap: 8, display: "inline-flex" }}>
                                                  <MatchSide code={m.homeSlot?.code} team={m.homeEntry} label={m.homeLabel} />
                                                  <span className="muted">vs</span>
                                                  <MatchSide code={m.awaySlot?.code} team={m.awayEntry} label={m.awayLabel} />
                                                </span>
                                              </td>
                                              <td data-label="สนาม" className="small">
                                                {m.venue ?? "-"}
                                              </td>
                                              <td data-label="สถานะ">
                                                <span className={`badge ${m.status === "FINISHED" ? "badge-success" : m.status === "LIVE" ? "badge-gold" : m.status === "CANCELLED" ? "badge-danger" : ""}`}>
                                                  {MATCH_STATUS_LABEL[m.status]}
                                                </span>
                                                {m.status !== "SCHEDULED" && <ScoreLine type={ev.scoringType} home={m.homeScore} away={m.awayScore} detail={m.scoreDetail} />}
                                              </td>
                                              <td className="text-right" data-label="">
                                                <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                                                  <MatchTimeButton action={saveMatchScheduleAction.bind(null, m.id)} matchLabel={`คู่ที่ ${m.matchNo}`} scheduledAt={m.scheduledAt} venue={m.venue} durationMinutes={duration} />
                                                  {m.homeEntry && m.awayEntry && m.status !== "CANCELLED" && (
                                                    <Link href={`/backend/livescore/match/${m.id}`} className={`btn btn-sm ${m.status === "LIVE" ? "btn-primary" : ""}`}>
                                                      <Radio size={13} /> บันทึกคะแนน
                                                    </Link>
                                                  )}
                                                </div>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      );
                                    })}
                                  </table>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
