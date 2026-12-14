import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { fullName, GENDER_LABEL, POSITION_LABEL, REVIEW_STATUS_LABEL, REVIEW_STATUSES } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { getFilterOptions, listOfficialsAdmin } from "@/services/admin/review.service";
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

export const metadata: Metadata = { title: "ตรวจสอบผู้ควบคุมทีม" };

export default async function AdminOfficialsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { query, params } = parseAdminQuery(await searchParams);
  const [{ items, total, page, pageSize }, { universities, sports }] = await Promise.all([listOfficialsAdmin(query), getFilterOptions()]);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="ตรวจสอบผู้ควบคุมทีม"
        description="ผู้จัดการทีม ผู้ควบคุมทีม และผู้ฝึกสอนของทุกมหาวิทยาลัย"
        breadcrumbs={[{ label: "ตรวจสอบผู้ควบคุมทีม" }]}
        actions={
          <DownloadLink href="/api/admin/export/officials" className="btn">
            <Download size={16} /> Export CSV
          </DownloadLink>
        }
      />
      <section className="card">
        <FilterBar
          basePath="/backend/admin/officials"
          values={params}
          searchPlaceholder="ค้นหาชื่อ นามสกุล หรือเลขบัตร"
          selects={[
            { name: "university", label: "มหาวิทยาลัย", options: universities.map((u) => ({ value: u.id, label: u.nameTh })) },
            { name: "sport", label: "ชนิดกีฬา", options: sports.map((s) => ({ value: s.id, label: s.nameTh })) },
            { name: "status", label: "สถานะ", options: REVIEW_STATUSES.map((s) => ({ value: s, label: REVIEW_STATUS_LABEL[s] })) },
          ]}
        />
        {items.length === 0 ? (
          <EmptyState title="ไม่พบข้อมูล" description="ลองเปลี่ยนคำค้นหาหรือตัวกรอง" />
        ) : (
          <ReviewForm action={reviewAction.bind(null, "official")} total={items.length}>
            <div className="table-wrap">
              <table className="table table-stack">
                <thead>
                  <tr>
                    <th className="col-check">
                      <span className="sr-only">เลือก</span>
                    </th>
                    <th>ชื่อ-นามสกุล</th>
                    <th>มหาวิทยาลัย</th>
                    <th>ชนิดกีฬา</th>
                    <th>ตำแหน่ง</th>
                    <th>สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((o) => (
                    <tr key={o.id}>
                      <td className="col-check" data-label="">
                        <input type="checkbox" name="ids" value={o.id} aria-label={`เลือก ${fullName(o.person)}`} style={{ width: 18, height: 18, accentColor: "var(--c-primary)" }} />
                      </td>
                      <td data-label="ชื่อ">
                        <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                          <PersonAvatar photoId={o.person.photoDocumentId} name={o.person.firstName} />
                          <div>
                            <div className="cell-title">{fullName(o.person)}</div>
                            <div className="cell-sub">
                              {GENDER_LABEL[o.person.gender]} · <span className="mono">{maskNationalId(o.person.nationalIdLast4)}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td data-label="มหาวิทยาลัย">{o.university.shortName}</td>
                      <td data-label="ชนิดกีฬา">{o.sport.nameTh}</td>
                      <td data-label="ตำแหน่ง">
                        <span className="badge badge-primary badge-plain">{POSITION_LABEL[o.position]}</span>
                      </td>
                      <td data-label="สถานะ">
                        <div className="stack" style={{ gap: 2 }}>
                          <StatusBadge status={o.status} />
                          {o.reviewNote && <span className="cell-sub">{o.reviewNote}</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ReviewForm>
        )}
        <Pagination basePath="/backend/admin/officials" params={params} page={page} pageSize={pageSize} total={total} />
      </section>
    </>
  );
}
