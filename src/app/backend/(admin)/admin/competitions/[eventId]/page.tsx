import { listVenues } from "@/services/admin/venue.service";
import { VenueDatalist } from "@/features/competition/VenueDatalist";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { CalendarClock, CheckCircle2, Dices, LockOpen, MapPin, Pencil, Plus, Save, Trash2, UserPlus, X } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { knockoutRoundName } from "@/lib/competition/bracket";
import {
  COMPETITION_FORMAT_LABEL, EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL, formatThaiDate, MATCH_STATUS_LABEL, STAGE_KIND_LABEL, toBangkokInputValue,
} from "@/lib/labels";
import { getCompetitionWorkspace } from "@/services/admin/competition.service";
import {
  addParticipantAction, confirmCompetitionAction, deleteCompetitionAction, unconfirmCompetitionAction, deleteMatchAction, deleteStageAction, generateCompetitionAction, removeParticipantAction, saveMatchAction, saveStageAction,
} from "@/features/competition/actions";
import { MatchSide as Side } from "@/features/competition/MatchSide";
import { GenerateForm, MatchFormButton, StageFormButton, type TeamOption } from "@/features/competition/CompetitionEditors";
import { ActionForm } from "@/components/forms/ActionForm";
import { SelectField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "ตารางการแข่งขัน" };

export default async function CompetitionWorkspacePage({ params }: { params: Promise<{ eventId: string }> }) {
  await requireAdmin();
  const { eventId } = await params;
  if (!uuidSchema.safeParse(eventId).success) notFound();
  const [event, allVenues] = await Promise.all([getCompetitionWorkspace(eventId), listVenues()]);
  if (!event) notFound();
  // Venues used by this sport first.
  const venues = [...allVenues].sort((a, b) => Number(b.sports.some((s) => s.id === event.sport.id)) - Number(a.sports.some((s) => s.id === event.sport.id)));

  const c = event.competition;
  const teams: TeamOption[] = event.entries.map((e) => ({ id: e.id, label: `${e.university.shortName} — ${e.university.nameTh}` }));
  const title = `${event.sport.nameTh} · ${event.nameTh}`;
  const isManual = c?.format === "MANUAL";
  const locked = Boolean(c?.confirmedAt);
  const slots = c?.stages.flatMap((st) => st.participants) ?? [];
  const openSlots = slots.filter((p) => !p.entryId).length;

  return (
    <>
      <VenueDatalist venues={venues} />
      <PageHeader
        homeHref="/backend/admin"
        title={title}
        description={`${EVENT_GENDER_LABEL[event.gender]} · ${EVENT_FORMAT_LABEL[event.format]} · ทีมที่ได้รับอนุมัติ ${event.entries.length} ทีม`}
        breadcrumbs={[{ label: "จัดตารางการแข่งขัน", href: "/backend/admin/competitions" }, { label: title }]}
      />
      <div className="stack" style={{ gap: 20 }}>
        <section className="card">
          <div className="card-header">
            <h2>ทีมที่ได้รับอนุมัติ ({event.entries.length})</h2>
          </div>
          <div className="card-body">
            {event.entries.length === 0 ? (
              <p className="muted">ยังไม่มีทีมที่ได้รับอนุมัติในรายการนี้ — อนุมัติรายการที่มหาวิทยาลัยส่งได้ที่เมนู “ตรวจสอบการส่งกีฬา”</p>
            ) : (
              <div className="chip-list">
                {event.entries.map((e) => (
                  <span key={e.id} className="chip" title={e.university.nameTh}>
                    {e.university.shortName}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>{c ? `รูปแบบปัจจุบัน: ${COMPETITION_FORMAT_LABEL[c.format]}` : "เลือกรูปแบบการจัดการแข่งขัน"}</h2>
            {c && !c.confirmedAt && (
              <ActionForm action={deleteCompetitionAction.bind(null, eventId)}>
                <ConfirmButton className="btn btn-sm btn-danger" title="ลบตารางการแข่งขัน" message="รอบ คู่แข่งขัน วันเวลา และสนามทั้งหมดของรายการนี้จะถูกลบ ต้องการลบใช่หรือไม่?" confirmText="ลบตาราง">
                  <Trash2 size={14} /> ลบตาราง
                </ConfirmButton>
              </ActionForm>
            )}
          </div>
          <div className="card-body">
            {c?.confirmedAt ? (
              <div className="row-between">
                <span className="row" style={{ gap: 8, color: "var(--c-success)", fontWeight: 700 }}>
                  <CheckCircle2 size={18} /> บันทึกโปรแกรมการแข่งขันแล้ว เมื่อ {formatThaiDate(c.confirmedAt, true)}
                </span>
                <ActionForm action={unconfirmCompetitionAction.bind(null, eventId)}>
                  <ConfirmButton className="btn btn-sm" tone="primary" title="ยกเลิกการบันทึก" message="โปรแกรมนี้จะถูกนำออกจากเมนู “ตารางแข่งขัน” และกลับมาแก้ไขได้ ต้องการดำเนินการใช่หรือไม่?" confirmText="ยกเลิกการบันทึก">
                    <LockOpen size={14} /> ยกเลิกการบันทึก
                  </ConfirmButton>
                </ActionForm>
                <p className="small muted" style={{ width: "100%" }}>
                  ยังแก้วันเวลา สนาม และหมายเหตุของแต่ละคู่ได้ ส่วนการเปลี่ยนรูปแบบ จับสลาก หรือเพิ่ม/ลบรอบและคู่ ต้องยกเลิกการบันทึกก่อน
                </p>
              </div>
            ) : (
              <>
                <GenerateForm action={generateCompetitionAction.bind(null, eventId)} allowed={event.sport.competitionFormats} teamCount={event.entries.length} hasCompetition={Boolean(c)} />
                {isManual && (
                  <div className="row-between" style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--c-border)" }}>
                    <span className="small muted">จัดรอบและคู่แข่งขันครบแล้ว กดบันทึกเพื่อยืนยันโปรแกรมการแข่งขัน</span>
                    <ActionForm action={confirmCompetitionAction.bind(null, eventId)}>
                      <SubmitButton className="btn btn-success" pendingText="กำลังบันทึก...">
                        <Save size={16} /> บันทึกโปรแกรมการแข่งขัน
                      </SubmitButton>
                    </ActionForm>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {c && (
          <>
            <div className="row-between">
              <h2 className="form-section-title">
                <CalendarClock size={18} /> ตารางการแข่งขัน
              </h2>
              <div className="row" style={{ gap: 8 }}>
                {!isManual && slots.length > 0 && (
                  <Link href={`/backend/admin/competitions/${eventId}/draw`} className={`btn btn-sm ${openSlots > 0 ? "btn-gold" : ""}`}>
                    <Dices size={14} /> {openSlots > 0 ? `จับสลาก (เหลือ ${openSlots} ตำแหน่ง)` : "ดูผลจับสลาก"}
                  </Link>
                )}
              {!locked && (
                <StageFormButton action={saveStageAction.bind(null, eventId, null)} className="btn btn-primary btn-sm">
                  <Plus size={14} /> เพิ่มรอบ / สาย
                </StageFormButton>
              )}
              </div>
            </div>

            {c.stages.length === 0 && (
              <section className="card">
                <EmptyState title="ยังไม่มีรอบการแข่งขัน" description="กด “เพิ่มรอบ / สาย” เพื่อสร้างรอบตามที่ทีมจัดกำหนด แล้วเพิ่มคู่แข่งขันทีละคู่" />
              </section>
            )}

            {c.stages.map((stage) => {
              const rounds = [...new Set(stage.matches.map((m) => m.round))];
              const nextRound = (rounds.at(-1) ?? 0) + (stage.kind === "KNOCKOUT" ? 1 : 0) || 1;
              const inStage = new Set(stage.participants.map((p) => p.entryId));
              const addable = teams.filter((t) => !inStage.has(t.id));
              return (
                <section key={stage.id} className="card">
                  <div className="card-header" style={{ background: "var(--c-primary-50)", borderRadius: "var(--radius-lg) var(--radius-lg) 0 0" }}>
                    <div>
                      <h2>{stage.name}</h2>
                      <div className="cell-sub row" style={{ gap: 10 }}>
                        <span>{STAGE_KIND_LABEL[stage.kind]}</span>
                        {stage.scheduledAt && (
                          <span className="row" style={{ gap: 4 }}>
                            <CalendarClock size={13} /> {formatThaiDate(stage.scheduledAt, true)}
                          </span>
                        )}
                        {stage.venue && (
                          <span className="row" style={{ gap: 4 }}>
                            <MapPin size={13} /> {stage.venue}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      {stage.kind !== "RANKING" && !locked && (
                        <MatchFormButton action={saveMatchAction.bind(null, eventId, null, stage.id)} teams={teams} defaultRound={nextRound}>
                          <Plus size={14} /> เพิ่มคู่
                        </MatchFormButton>
                      )}
                      <StageFormButton
                        action={saveStageAction.bind(null, eventId, stage.id)}
                        stage={{ name: stage.name, kind: stage.kind, scheduledAt: toBangkokInputValue(stage.scheduledAt), venue: stage.venue ?? "" }}
                      >
                        <Pencil size={14} /> แก้ไข
                      </StageFormButton>
                      {!locked && (
                        <ActionForm action={deleteStageAction.bind(null, eventId)}>
                          <input type="hidden" name="id" value={stage.id} />
                          <ConfirmButton className="btn btn-sm btn-danger btn-icon" title={`ลบ ${stage.name}`} message="คู่แข่งขันทั้งหมดในรอบนี้จะถูกลบด้วย ต้องการลบใช่หรือไม่?" confirmText="ลบ">
                            <Trash2 size={14} aria-label="ลบรอบ" />
                          </ConfirmButton>
                        </ActionForm>
                      )}
                    </div>
                  </div>

                  {stage.kind !== "KNOCKOUT" && (
                    <div className="card-body stack" style={{ gap: 10, borderBottom: "1px solid var(--c-border)" }}>
                      <div className="small muted">{stage.kind === "RANKING" ? "ลำดับการแข่งขัน / การแสดง" : "ตำแหน่งในสาย"}</div>
                      {stage.participants.length === 0 ? (
                        <span className="small muted">ยังไม่มีทีม</span>
                      ) : (
                        <div className="chip-list">
                          {stage.participants.map((p) => (
                            <span key={p.id} className="chip" title={p.entry?.university.nameTh}>
                              <strong className="mono">{p.code}</strong> {p.entry ? p.entry.university.shortName : <span className="muted">รอจับสลาก</span>}
                              {isManual && !locked && (
                                <ActionForm action={removeParticipantAction.bind(null, eventId)}>
                                  <input type="hidden" name="id" value={p.id} />
                                  <button type="submit" className="btn-ghost" style={{ border: 0, background: "none", cursor: "pointer", padding: 0, display: "inline-flex" }} aria-label={`นำ ${p.entry?.university.shortName ?? p.code} ออก`}>
                                    <X size={12} />
                                  </button>
                                </ActionForm>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                      {isManual && !locked && addable.length > 0 && (
                        <ActionForm action={addParticipantAction.bind(null, eventId, stage.id)} className="row" resetOnSuccess>
                          <div style={{ minWidth: 260 }}>
                            <SelectField label="เพิ่มทีม" name="entryId" placeholder="— เลือกทีม —" options={addable.map((t) => ({ value: t.id, label: t.label }))} />
                          </div>
                          <SubmitButton className="btn btn-sm" pendingText="...">
                            <UserPlus size={14} /> เพิ่ม
                          </SubmitButton>
                        </ActionForm>
                      )}
                    </div>
                  )}

                  {stage.matches.length > 0 && (
                    <div className="table-wrap">
                      <table className="table table-stack">
                        <thead>
                          <tr>
                            <th style={{ width: 64 }}>คู่ที่</th>
                            <th>คู่แข่งขัน</th>
                            <th>วันเวลา</th>
                            <th>สนาม</th>
                            <th>สถานะ</th>
                            <th className="text-right">จัดการ</th>
                          </tr>
                        </thead>
                        {rounds.map((r) => {
                          const ms = stage.matches.filter((m) => m.round === r);
                          const roundTitle = stage.kind === "KNOCKOUT" ? knockoutRoundName(ms.length) : `นัดที่ ${r}`;
                          return (
                            <tbody key={r}>
                              <tr>
                                <td colSpan={6} style={{ background: "var(--c-surface-2)", fontWeight: 700, color: "var(--c-primary-800)" }}>
                                  {roundTitle}
                                </td>
                              </tr>
                              {ms.map((m) => (
                                <tr key={m.id} style={m.isBye ? { opacity: 0.6 } : undefined}>
                                  <td data-label="คู่ที่" className="mono">
                                    {m.matchNo}
                                  </td>
                                  <td data-label="คู่แข่งขัน">
                                    {m.isBye ? (
                                      <span className="row" style={{ gap: 8, display: "inline-flex" }}>
                                        {m.homeSlot || m.homeEntry || (m.homeLabel && m.homeLabel !== "บาย") ? (
                                          <Side code={m.homeSlot?.code} team={m.homeEntry} label={m.homeLabel} />
                                        ) : (
                                          <Side code={m.awaySlot?.code} team={m.awayEntry} label={m.awayLabel} />
                                        )}
                                        <span className="badge">ได้บาย</span>
                                      </span>
                                    ) : (
                                      <span className="row" style={{ gap: 8, display: "inline-flex" }}>
                                        <Side code={m.homeSlot?.code} team={m.homeEntry} label={m.homeLabel} />
                                        <span className="muted">vs</span>
                                        <Side code={m.awaySlot?.code} team={m.awayEntry} label={m.awayLabel} />
                                      </span>
                                    )}
                                  </td>
                                  <td data-label="วันเวลา" className="small nowrap">
                                    {m.isBye ? "-" : formatThaiDate(m.scheduledAt, true)}
                                  </td>
                                  <td data-label="สนาม" className="small">
                                    {m.venue ?? "-"}
                                  </td>
                                  <td data-label="สถานะ">
                                    <span className={`badge ${m.status === "FINISHED" ? "badge-success" : m.status === "LIVE" ? "badge-gold" : m.status === "CANCELLED" ? "badge-danger" : ""}`}>
                                      {m.isBye ? "บาย" : MATCH_STATUS_LABEL[m.status]}
                                    </span>
                                  </td>
                                  <td data-label="" className="text-right">
                                    {!m.isBye && (
                                      <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                                        <MatchFormButton
                                          action={saveMatchAction.bind(null, eventId, m.id, null)}
                                          teams={teams}
                                          className="btn btn-sm btn-icon"
                                          title={`แก้ไขคู่ที่ ${m.matchNo}`}
                                          match={{
                                            round: m.round,
                                            homeEntryId: m.homeEntryId ?? "",
                                            awayEntryId: m.awayEntryId ?? "",
                                            homeLabel: m.homeLabel ?? "",
                                            awayLabel: m.awayLabel ?? "",
                                            scheduledAt: toBangkokInputValue(m.scheduledAt),
                                            venue: m.venue ?? "",
                                            note: m.note ?? "",
                                          }}
                                        >
                                          <Pencil size={14} />
                                        </MatchFormButton>
                                        {!locked && (
                                          <ActionForm action={deleteMatchAction.bind(null, eventId)}>
                                            <input type="hidden" name="id" value={m.id} />
                                            <ConfirmButton className="btn btn-sm btn-icon btn-danger" title={`ลบคู่ที่ ${m.matchNo}`} message="ต้องการลบคู่การแข่งขันนี้ใช่หรือไม่?" confirmText="ลบ">
                                              <Trash2 size={14} aria-label="ลบคู่" />
                                            </ConfirmButton>
                                          </ActionForm>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          );
                        })}
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </>
        )}
      </div>
    </>
  );
}
