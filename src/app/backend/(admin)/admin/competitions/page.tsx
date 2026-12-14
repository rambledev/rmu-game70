import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { COMPETITION_FORMAT_LABEL, EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL } from "@/lib/labels";
import { listCompetitionOverview } from "@/services/admin/competition.service";
import { saveSportFormatsAction } from "@/features/competition/actions";
import { SportFormatsButton } from "@/features/competition/SportFormatsButton";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "จัดตารางการแข่งขัน" };

function drawBadge(c: { format: string; stages: { participants: { entryId: string | null }[] }[] } | null) {
  if (!c || c.format === "MANUAL") return <span className="muted">-</span>;
  const slots = c.stages.flatMap((s) => s.participants);
  const drawn = slots.filter((p) => p.entryId).length;
  if (slots.length === 0) return <span className="muted">-</span>;
  return drawn === slots.length ? <span className="badge badge-success">ครบแล้ว</span> : <span className="badge badge-warning">{drawn}/{slots.length}</span>;
}

export default async function CompetitionsPage() {
  await requireAdmin();
  const sports = await listCompetitionOverview();
  const events = sports.flatMap((s) => s.events);
  const scheduled = events.filter((e) => e.competition).length;

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดตารางการแข่งขัน"
        description={`จัดตารางแล้ว ${scheduled} จาก ${events.length} รายการ — ระบบใช้เฉพาะทีมที่ Admin อนุมัติแล้ว`}
        breadcrumbs={[{ label: "จัดตารางการแข่งขัน" }]}
      />
      <div className="stack">
        {sports.map((s) => (
          <section key={s.id} className="card">
            <div className="card-header" style={{ background: "var(--c-primary-50)", borderRadius: "var(--radius-lg) var(--radius-lg) 0 0" }}>
              <div>
                <h2>{s.nameTh}</h2>
                <div className="chip-list" style={{ marginTop: 6 }}>
                  {s.competitionFormats.map((f) => (
                    <span key={f} className="chip">
                      {COMPETITION_FORMAT_LABEL[f]}
                    </span>
                  ))}
                </div>
              </div>
              <SportFormatsButton action={saveSportFormatsAction.bind(null, s.id)} sportName={s.nameTh} current={s.competitionFormats} />
            </div>
            {s.events.length === 0 ? (
              <div className="card-body muted small">ยังไม่มีรายการแข่งขันย่อย</div>
            ) : (
              <div className="table-wrap">
                <table className="table table-stack">
                  <thead>
                    <tr>
                      <th>รายการ</th>
                      <th className="num">ทีมที่อนุมัติ</th>
                      <th>รูปแบบที่ใช้</th>
                      <th className="num">คู่แข่งขัน</th>
                      <th>จับสลาก</th>
                      <th className="text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.events.map((e) => (
                      <tr key={e.id}>
                        <td data-label="รายการ">
                          <div className="cell-title">{e.nameTh}</div>
                          <div className="cell-sub">
                            {EVENT_GENDER_LABEL[e.gender]} · {EVENT_FORMAT_LABEL[e.format]}
                          </div>
                        </td>
                        <td data-label="ทีมที่อนุมัติ" className="num">
                          {e._count.entries}
                        </td>
                        <td data-label="รูปแบบที่ใช้">
                          {e.competition ? <span className="badge badge-primary">{COMPETITION_FORMAT_LABEL[e.competition.format]}</span> : <span className="badge">ยังไม่จัดตาราง</span>}
                          {e.competition?.confirmedAt && (
                            <span className="badge badge-success" style={{ marginLeft: 6 }}>
                              บันทึกแล้ว
                            </span>
                          )}
                        </td>
                        <td data-label="คู่แข่งขัน" className="num">
                          {e.competition ? e.competition._count.matches : "-"}
                        </td>
                        <td data-label="จับสลาก">{drawBadge(e.competition)}</td>
                        <td data-label="" className="text-right">
                          <Link href={`/backend/admin/competitions/${e.id}`} className="btn btn-sm btn-primary">
                            <CalendarRange size={14} /> {e.competition ? "ดู / แก้ไขตาราง" : "จัดตาราง"}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
