import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { calculateAge, fullName, GENDER_LABEL, REVIEW_STATUS_LABEL, REVIEW_STATUSES } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { getFilterOptions, listAthleteRegistrationsAdmin } from "@/services/admin/review.service";
import { reviewAction } from "@/features/admin/actions";
import { ReviewForm } from "@/features/admin/ReviewForm";
import { parseAdminQuery } from "@/features/admin/reviewParams";
import { PageHeader } from "@/components/layout/PageHeader";
import { DownloadLink } from "@/components/ui/DownloadLink";
import { FilterBar } from "@/components/tables/FilterBar";
import { Pagination } from "@/components/tables/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PersonAvatar } from "@/components/ui/PersonAvatar";

export const metadata: Metadata = { title: "ตรวจสอบนักกีฬา" };

export default async function AdminAthletesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { query, params } = parseAdminQuery(await searchParams);
  const [{ items, total, page, pageSize }, { universities, sports }] = await Promise.all([listAthleteRegistrationsAdmin(query), getFilterOptions()]);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="ตรวจสอบนักกีฬา"
        description="ตรวจสอบคุณสมบัติและข้อมูลนักกีฬารายบุคคลในแต่ละรายการแข่งขัน"
        breadcrumbs={[{ label: "ตรวจสอบนักกีฬา" }]}
        actions={
          <DownloadLink href="/api/admin/export/athletes" className="btn">
            <Download size={16} /> Export CSV
          </DownloadLink>
        }
      />
      <section className="card">
        <FilterBar
          basePath="/backend/admin/athletes"
          values={params}
          searchPlaceholder="ค้นหาชื่อ นามสกุล หรือเลขบัตร"
          selects={[
            { name: "university", label: "มหาวิทยาลัย", options: universities.map((u) => ({ value: u.id, label: u.nameTh })) },
            { name: "sport", label: "ชนิดกีฬา", options: sports.map((s) => ({ value: s.id, label: s.nameTh })) },
            { name: "status", label: "สถานะ", options: REVIEW_STATUSES.map((s) => ({ value: s, label: REVIEW_STATUS_LABEL[s] })) },
          ]}
        />
        {items.length === 0 ? (
          <EmptyState title="ไม่พบข้อมูลนักกีฬา" description="ลองเปลี่ยนคำค้นหาหรือตัวกรอง" />
        ) : (
          <ReviewForm action={reviewAction.bind(null, "athlete")} total={items.length}>
            <div className="table-wrap">
              <table className="table table-stack">
                <thead>
                  <tr>
                    <th className="col-check">
                      <span className="sr-only">เลือก</span>
                    </th>
                    <th>นักกีฬา</th>
                    <th>มหาวิทยาลัย</th>
                    <th>ชนิดกีฬา / รายการ</th>
                    <th>เพศ / อายุ</th>
                    <th>สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => (
                    <tr key={r.id}>
                      <td className="col-check" data-label="">
                        <input type="checkbox" name="ids" value={r.id} aria-label={`เลือก ${fullName(r.person)}`} style={{ width: 18, height: 18, accentColor: "var(--c-primary)" }} />
                      </td>
                      <td data-label="นักกีฬา">
                        <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                          <PersonAvatar photoId={r.person.photoDocumentId} name={r.person.firstName} />
                          <div>
                            <div className="cell-title">{fullName(r.person)}</div>
                            <div className="cell-sub mono">{maskNationalId(r.person.nationalIdLast4)}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="มหาวิทยาลัย">{r.university.shortName}</td>
                      <td data-label="รายการ">
                        <div className="cell-title">{r.entry.sportEvent.sport.nameTh}</div>
                        <div className="cell-sub">{r.entry.sportEvent.nameTh}</div>
                      </td>
                      <td data-label="เพศ / อายุ" className="nowrap">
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
        <Pagination basePath="/backend/admin/athletes" params={params} page={page} pageSize={pageSize} total={total} />
      </section>
    </>
  );
}
