import type { Metadata } from "next";
import { requireUniversity } from "@/lib/auth";
import { listEntriesForUniversity } from "@/services/entry.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { SubmitEntriesForm, type SubmissionRow } from "@/features/registration/SubmitEntriesForm";
import { REVIEW_STATUS_LABEL, REVIEW_STATUSES } from "@/lib/labels";

export const metadata: Metadata = { title: "ตรวจสอบรายการที่ส่ง" };

export default async function SubmissionsPage() {
  const { universityId } = await requireUniversity();
  const entries = await listEntriesForUniversity(universityId);
  const rows: SubmissionRow[] = entries.map((e) => ({
    id: e.id,
    sportName: e.sportEvent.sport.nameTh,
    eventName: e.sportEvent.nameTh,
    athleteCount: e._count.registrations,
    minAthletes: e.sportEvent.minAthletes,
    maxAthletes: e.sportEvent.maxAthletes,
    status: e.status,
    submittedAt: e.submittedAt?.toISOString() ?? null,
    reviewedAt: e.reviewedAt?.toISOString() ?? null,
    reviewNote: e.reviewNote,
  }));
  const counts = REVIEW_STATUSES.map((s) => ({ s, n: rows.filter((r) => r.status === s).length })).filter((x) => x.n > 0);

  return (
    <>
      <PageHeader
        title="ตรวจสอบรายการที่ส่ง"
        description="ติดตามสถานะการส่งและผลการตรวจสอบของแต่ละรายการแข่งขัน"
        breadcrumbs={[{ label: "ตรวจสอบรายการที่ส่ง" }]}
      />
      <section className="card">
        <div className="card-header">
          <h2>รายการแข่งขันทั้งหมด ({rows.length})</h2>
          <div className="row" style={{ gap: 6 }}>
            {counts.map(({ s, n }) => (
              <span key={s} className="badge badge-plain">
                {REVIEW_STATUS_LABEL[s]} {n}
              </span>
            ))}
          </div>
        </div>
        <SubmitEntriesForm rows={rows} />
      </section>
    </>
  );
}
