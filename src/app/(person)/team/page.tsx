import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { requirePerson } from "@/lib/auth";
import { fullName, GENDER_LABEL } from "@/lib/labels";
import { canUniversityModify } from "@/lib/permissions";
import { getTeamBoard } from "@/services/team-manager.service";
import { addTeamAthleteAction, removeTeamAthleteAction, submitTeamEntryAction } from "@/features/person/actions";
import { AddAthleteForm, SubmitEntryButton } from "@/features/person/TeamEntryTools";
import { ToggleButton } from "@/features/admin/CredentialDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = { title: "จัดการรายชื่อนักกีฬา" };

export default async function TeamPage() {
  const ctx = await requirePerson("TEAM_MANAGER");
  const { sports, candidates } = await getTeamBoard(ctx);
  return (
    <>
      <PageHeader title="จัดการรายชื่อนักกีฬา" description={`${ctx.user.universityName ?? ""} — เลือกนักกีฬาที่ลงทะเบียนกับมหาวิทยาลัยแล้วเข้ารายการแข่งขัน แล้วส่งให้ส่วนกลางตรวจสอบ`} />
      {sports.length === 0 ? (
        <section className="card"><EmptyState title="ยังไม่มีชนิดกีฬาที่ท่านดูแล" description="กรุณาติดต่อตัวแทนมหาวิทยาลัยให้เพิ่มท่านเป็นผู้จัดการทีม" /></section>
      ) : (
        sports.map((sport) => (
          <section key={sport.id} className="stack" style={{ gap: 12 }}>
            <h2>{sport.nameTh}</h2>
            {sport.events.length === 0 && <p className="muted">มหาวิทยาลัยยังไม่ได้เลือกส่งรายการในชนิดกีฬานี้</p>}
            {sport.events.map((ev) => {
              const entry = ev.entries[0];
              const editable = canUniversityModify(entry.status) && ev.isOpen && sport.isOpen;
              const taken = new Set(entry.registrations.map((r) => r.person.id));
              const options = candidates
                .filter((c) => !taken.has(c.id) && (ev.gender === "MIXED" || ev.gender === "OPEN" || c.gender === ev.gender))
                .map((c) => ({ id: c.id, label: `${fullName(c)} (${GENDER_LABEL[c.gender]})` }));
              return (
                <article key={ev.id} className="card">
                  <div className="card-header">
                    <h3>{ev.nameTh}</h3>
                    <span className="row" style={{ gap: 8 }}>
                      <span className="small muted">{entry.registrations.length} / {ev.maxAthletes} คน (ขั้นต่ำ {ev.minAthletes})</span>
                      <StatusBadge status={entry.status} />
                    </span>
                  </div>
                  <div className="card-body stack" style={{ gap: 12 }}>
                    {entry.reviewNote && <div className="alert alert-warning small">หมายเหตุจากส่วนกลาง: {entry.reviewNote}</div>}
                    {entry.registrations.length === 0 ? (
                      <p className="small muted">ยังไม่มีนักกีฬาในรายชื่อ</p>
                    ) : (
                      <ol className="stack" style={{ gap: 6, margin: 0, paddingLeft: 22 }}>
                        {entry.registrations.map((r) => (
                          <li key={r.id}>
                            <span className="row" style={{ gap: 8 }}>
                              {fullName(r.person)} <StatusBadge status={r.status} />
                              {editable && canUniversityModify(r.status) && (
                                <ToggleButton action={removeTeamAthleteAction} id={r.id} className="btn btn-sm btn-ghost" confirm={{ title: "นำนักกีฬาออก", message: `นำ ${fullName(r.person)} ออกจาก ${ev.nameTh} ใช่หรือไม่?` }}>
                                  <Trash2 size={14} /> <span className="sr-only">นำ {fullName(r.person)} ออก</span>
                                </ToggleButton>
                              )}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                    {editable ? (
                      <>
                        {entry.registrations.length < ev.maxAthletes && <AddAthleteForm action={addTeamAthleteAction.bind(null, entry.id)} options={options} label={ev.nameTh} />}
                        {["DRAFT", "REVISION_REQUIRED"].includes(entry.status) && (
                          <div className="row" style={{ gap: 8 }}>
                            <SubmitEntryButton action={submitTeamEntryAction} entryId={entry.id} count={entry.registrations.length} min={ev.minAthletes} />
                            {entry.registrations.length < ev.minAthletes && <span className="small muted">ต้องมีนักกีฬาอย่างน้อย {ev.minAthletes} คนก่อนส่ง</span>}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="small muted">รายการนี้ส่งตรวจสอบแล้วหรือปิดรับสมัคร จึงแก้ไขรายชื่อไม่ได้</p>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        ))
      )}
    </>
  );
}
