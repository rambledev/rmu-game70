import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListOrdered, Radio } from "lucide-react";
import { requireScorer } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { isRankingType } from "@/lib/competition/scoring";
import { knockoutRoundName } from "@/lib/competition/bracket";
import { formatThaiDate, MATCH_STATUS_LABEL, STAGE_KIND_LABEL } from "@/lib/labels";
import { getScorerEvent } from "@/services/livescore.service";
import { MatchSide } from "@/features/competition/MatchSide";
import { ScoreLine } from "@/features/livescore/ScoreLine";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "บันทึกผล" };

const statusBadge = (s: keyof typeof MATCH_STATUS_LABEL) => `badge ${s === "FINISHED" ? "badge-success" : s === "LIVE" ? "badge-gold" : s === "CANCELLED" ? "badge-danger" : ""}`;

export default async function ScorerEventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const user = await requireScorer();
  const { eventId } = await params;
  if (!uuidSchema.safeParse(eventId).success) notFound();
  const ev = await getScorerEvent(user, eventId);
  if (!ev) notFound();
  const title = `${ev.sport.nameTh} · ${ev.nameTh}`;
  const stages = ev.competition?.confirmedAt ? ev.competition.stages : [];

  return (
    <>
      <PageHeader homeHref="/backend/livescore" title={title} description="เลือกคู่หรือรอบที่จะบันทึกผล" breadcrumbs={[{ label: "บันทึกผลการแข่งขัน", href: "/backend/livescore" }, { label: title }]} />
      {stages.length === 0 ? (
        <section className="card">
          <EmptyState title="ยังไม่มีโปรแกรมการแข่งขันที่บันทึก" description="ผู้ดูแลระบบต้องจัดตารางและบันทึกโปรแกรมการแข่งขันก่อน" />
        </section>
      ) : (
        <div className="stack" style={{ gap: 16 }}>
          {stages.map((st) => {
            const ranking = st.matches.length === 0 && (st.kind === "RANKING" || isRankingType(ev.scoringType) || st._count.participants > 0);
            const rounds = [...new Set(st.matches.map((m) => m.round))];
            return (
              <section key={st.id} className="card">
                <div className="card-header">
                  <h2>{st.name}</h2>
                  <span className="small muted">{STAGE_KIND_LABEL[st.kind]}</span>
                </div>
                {ranking ? (
                  <div className="card-body row-between">
                    <span className="row" style={{ gap: 8 }}>
                      <span className={statusBadge(st.status)}>{MATCH_STATUS_LABEL[st.status]}</span>
                      <span className="small muted">{st._count.participants} ทีม</span>
                    </span>
                    <Link href={`/backend/livescore/stage/${st.id}`} className="btn btn-sm btn-primary">
                      <ListOrdered size={14} /> บันทึกผลจัดอันดับ
                    </Link>
                  </div>
                ) : st.matches.length === 0 ? (
                  <div className="card-body small muted">ยังไม่มีคู่การแข่งขัน</div>
                ) : (
                  <div className="table-wrap">
                    <table className="table table-stack">
                      <thead>
                        <tr>
                          <th style={{ width: 64 }}>คู่ที่</th>
                          <th>วันเวลา / สนาม</th>
                          <th>คู่แข่งขัน</th>
                          <th>ผล</th>
                          <th className="text-right"></th>
                        </tr>
                      </thead>
                      {rounds.map((r) => {
                        const ms = st.matches.filter((m) => m.round === r);
                        return (
                          <tbody key={r}>
                            <tr>
                              <td colSpan={5} style={{ background: "var(--c-surface-2)", fontWeight: 700, color: "var(--c-primary-800)" }}>
                                {st.kind === "KNOCKOUT" ? knockoutRoundName(ms.length) : `นัดที่ ${r}`}
                              </td>
                            </tr>
                            {ms.map((m) => {
                              const ready = Boolean(m.homeEntry && m.awayEntry) && m.status !== "CANCELLED";
                              return (
                                <tr key={m.id}>
                                  <td data-label="คู่ที่" className="mono">{m.matchNo}</td>
                                  <td data-label="วันเวลา" className="small">
                                    {m.scheduledAt ? formatThaiDate(m.scheduledAt, true) : <span className="muted">ยังไม่กำหนด</span>}
                                    {m.venue && <div className="cell-sub">{m.venue}</div>}
                                  </td>
                                  <td data-label="คู่แข่งขัน">
                                    <span className="row" style={{ gap: 8, display: "inline-flex" }}>
                                      <MatchSide code={m.homeSlot?.code} team={m.homeEntry} label={m.homeLabel} />
                                      <span className="muted">vs</span>
                                      <MatchSide code={m.awaySlot?.code} team={m.awayEntry} label={m.awayLabel} />
                                    </span>
                                  </td>
                                  <td data-label="ผล">
                                    {m.status === "SCHEDULED" ? <span className={statusBadge(m.status)}>{MATCH_STATUS_LABEL[m.status]}</span> : (
                                      <span className="row" style={{ gap: 8 }}>
                                        <ScoreLine type={ev.scoringType} home={m.homeScore} away={m.awayScore} detail={null} />
                                        <span className={statusBadge(m.status)}>{MATCH_STATUS_LABEL[m.status]}</span>
                                      </span>
                                    )}
                                  </td>
                                  <td className="text-right" data-label="">
                                    {ready ? (
                                      <Link href={`/backend/livescore/match/${m.id}`} className={`btn btn-sm ${m.status === "LIVE" ? "btn-primary" : ""}`}>
                                        <Radio size={14} /> {m.status === "SCHEDULED" ? "เริ่มบันทึก" : m.status === "LIVE" ? "บันทึกต่อ" : "ดู/แก้ไขผล"}
                                      </Link>
                                    ) : (
                                      <span className="small muted">รอทราบทีม</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        );
                      })}
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
