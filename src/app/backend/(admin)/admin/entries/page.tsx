import type { Metadata } from "next";
import Link from "next/link";
import { Download, Eye } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { formatThaiDate, REVIEW_STATUS_LABEL, REVIEW_STATUSES } from "@/lib/labels";
import { getFilterOptions, listEntriesAdmin } from "@/services/admin/review.service";
import { reviewAction } from "@/features/admin/actions";
import { ReviewForm } from "@/features/admin/ReviewForm";
import { parseAdminQuery } from "@/features/admin/reviewParams";
import { PageHeader } from "@/components/layout/PageHeader";
import { DownloadLink } from "@/components/ui/DownloadLink";
import { FilterBar } from "@/components/tables/FilterBar";
import { Pagination } from "@/components/tables/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = { title: "ตรวจสอบการส่งกีฬา" };

export default async function AdminEntriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { query, params } = parseAdminQuery(await searchParams);
  const [{ items, total, page, pageSize }, { universities, sports }] = await Promise.all([listEntriesAdmin(query), getFilterOptions()]);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="ตรวจสอบการส่งกีฬา"
        description="ตรวจสอบรายการแข่งขันที่แต่ละมหาวิทยาลัยส่งเข้าร่วม — อนุมัติ ไม่อนุมัติ หรือส่งกลับเพื่อแก้ไขพร้อมระบุเหตุผล"
        breadcrumbs={[{ label: "ตรวจสอบการส่งกีฬา" }]}
        actions={
          <DownloadLink href="/api/admin/export/entries" className="btn">
            <Download size={16} /> Export CSV
          </DownloadLink>
        }
      />
      <section className="card">
        <FilterBar
          basePath="/backend/admin/entries"
          values={params}
          hideSearch
          selects={[
            { name: "university", label: "มหาวิทยาลัย", options: universities.map((u) => ({ value: u.id, label: u.nameTh })) },
            { name: "sport", label: "ชนิดกีฬา", options: sports.map((s) => ({ value: s.id, label: s.nameTh })) },
            { name: "status", label: "สถานะ", options: REVIEW_STATUSES.map((s) => ({ value: s, label: REVIEW_STATUS_LABEL[s] })) },
          ]}
        />
        {items.length === 0 ? (
          <EmptyState title="ไม่พบรายการ" description="ลองเปลี่ยนตัวกรอง" />
        ) : (
          <ReviewForm action={reviewAction.bind(null, "entry")} total={items.length}>
            <div className="table-wrap">
              <table className="table table-stack">
                <thead>
                  <tr>
                    <th className="col-check">
                      <span className="sr-only">เลือก</span>
                    </th>
                    <th>มหาวิทยาลัย</th>
                    <th>ชนิดกีฬา / รายการ</th>
                    <th className="num">ผู้สมัคร</th>
                    <th>วันที่ส่ง</th>
                    <th>สถานะ</th>
                    <th className="text-right">ดู</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((e) => (
                    <tr key={e.id}>
                      <td className="col-check" data-label="">
                        <input type="checkbox" name="ids" value={e.id} aria-label={`เลือก ${e.university.shortName} ${e.sportEvent.sport.nameTh} ${e.sportEvent.nameTh}`} style={{ width: 18, height: 18, accentColor: "var(--c-primary)" }} />
                      </td>
                      <td data-label="มหาวิทยาลัย">
                        <div className="cell-title">{e.university.shortName}</div>
                        <div className="cell-sub">{e.university.nameTh}</div>
                      </td>
                      <td data-label="รายการ">
                        <div className="cell-title">{e.sportEvent.sport.nameTh}</div>
                        <div className="cell-sub">{e.sportEvent.nameTh}</div>
                      </td>
                      <td data-label="ผู้สมัคร" className="num">
                        <span style={{ color: e._count.registrations < e.sportEvent.minAthletes ? "var(--c-danger)" : undefined, fontWeight: 600 }}>{e._count.registrations}</span>
                        <span className="cell-sub"> / {e.sportEvent.minAthletes}–{e.sportEvent.maxAthletes}</span>
                      </td>
                      <td data-label="วันที่ส่ง" className="nowrap small">
                        {formatThaiDate(e.submittedAt, true)}
                      </td>
                      <td data-label="สถานะ">
                        <div className="stack" style={{ gap: 2 }}>
                          <StatusBadge status={e.status} />
                          {e.reviewNote && <span className="cell-sub">{e.reviewNote}</span>}
                        </div>
                      </td>
                      <td className="text-right" data-label="">
                        <Link href={`/backend/admin/entries/${e.id}`} className="btn btn-sm">
                          <Eye size={14} /> ดู
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ReviewForm>
        )}
        <Pagination basePath="/backend/admin/entries" params={params} page={page} pageSize={pageSize} total={total} />
      </section>
    </>
  );
}
