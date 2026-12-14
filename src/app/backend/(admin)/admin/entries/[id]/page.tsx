import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { calculateAge, EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL, formatThaiDate, fullName, GENDER_LABEL } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { getEntryAdmin } from "@/services/admin/review.service";
import { reviewAction } from "@/features/admin/actions";
import { ReviewForm } from "@/features/admin/ReviewForm";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "รายละเอียดรายการที่ส่ง" };

export default async function AdminEntryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const e = await getEntryAdmin(id);
  if (!e) notFound();
  const ev = e.sportEvent;

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title={`${ev.sport.nameTh} · ${ev.nameTh}`}
        description={e.university.nameTh}
        breadcrumbs={[{ label: "ตรวจสอบการส่งกีฬา", href: "/backend/admin/entries" }, { label: `${e.university.shortName} ${ev.nameTh}` }]}
        actions={<StatusBadge status={e.status} />}
      />
      <div className="stack" style={{ gap: 20 }}>
        <section className="card">
          <div className="card-header">
            <h2>ผลการตรวจสอบรายการแข่งขัน</h2>
          </div>
          <div className="card-body grid grid-2">
            <dl className="dl">
              <dt>ประเภท</dt>
              <dd>
                {EVENT_GENDER_LABEL[ev.gender]} · {EVENT_FORMAT_LABEL[ev.format]}
              </dd>
              <dt>จำนวนนักกีฬาที่กำหนด</dt>
              <dd>
                {ev.minAthletes}–{ev.maxAthletes} คน (ส่งมา {e.registrations.length} คน)
              </dd>
              <dt>เงื่อนไขอายุ</dt>
              <dd>{ev.minAge || ev.maxAge ? `${ev.minAge ?? "-"} ถึง ${ev.maxAge ?? "-"} ปี` : "ไม่กำหนด"}</dd>
            </dl>
            <dl className="dl">
              <dt>วันที่ส่ง</dt>
              <dd>{formatThaiDate(e.submittedAt, true)}</dd>
              <dt>ตรวจสอบล่าสุด</dt>
              <dd>
                {formatThaiDate(e.reviewedAt, true)} {e.reviewedBy ? `โดย ${e.reviewedBy.displayName}` : ""}
              </dd>
              <dt>เหตุผล</dt>
              <dd>{e.reviewNote ?? "-"}</dd>
            </dl>
          </div>
          <ReviewForm action={reviewAction.bind(null, "entry")} total={1} single>
            <input type="hidden" name="ids" value={e.id} />
          </ReviewForm>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>รายชื่อนักกีฬาในรายการ ({e.registrations.length})</h2>
          </div>
          {e.registrations.length === 0 ? (
            <EmptyState title="ยังไม่มีนักกีฬาในรายการนี้" />
          ) : (
            <ReviewForm action={reviewAction.bind(null, "athlete")} total={e.registrations.length}>
              <div className="table-wrap">
                <table className="table table-stack">
                  <thead>
                    <tr>
                      <th className="col-check">
                        <span className="sr-only">เลือก</span>
                      </th>
                      <th>นักกีฬา</th>
                      <th>เลขบัตร</th>
                      <th>เพศ / อายุ</th>
                      <th>สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {e.registrations.map((r) => (
                      <tr key={r.id}>
                        <td className="col-check" data-label="">
                          <input type="checkbox" name="ids" value={r.id} aria-label={`เลือก ${fullName(r.person)}`} style={{ width: 18, height: 18, accentColor: "var(--c-primary)" }} />
                        </td>
                        <td data-label="นักกีฬา">
                          <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                            <PersonAvatar photoId={r.person.photoDocumentId} name={r.person.firstName} />
                            <span className="cell-title">{fullName(r.person)}</span>
                          </div>
                        </td>
                        <td data-label="เลขบัตร" className="mono nowrap">
                          {maskNationalId(r.person.nationalIdLast4)}
                        </td>
                        <td data-label="เพศ / อายุ">
                          {GENDER_LABEL[r.person.gender]} · {calculateAge(r.person.birthDate) ?? "-"} ปี
                        </td>
                        <td data-label="สถานะ">
                          <div className="stack" style={{ gap: 2 }}>
                            <StatusBadge status={r.status} />
                            {r.reviewNote && <span className="cell-sub">{r.reviewNote}</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ReviewForm>
          )}
        </section>
      </div>
    </>
  );
}
