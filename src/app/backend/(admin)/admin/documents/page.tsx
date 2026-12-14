import type { Metadata } from "next";
import { ExternalLink, FileText, Trash2 } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { DOCUMENT_TYPE_LABEL, formatThaiDate, fullName, type DocumentTypeKey } from "@/lib/labels";
import { getFilterOptions, listDocumentsAdmin } from "@/services/admin/review.service";
import { deleteDocumentAction } from "@/features/admin/actions";
import { parseAdminQuery } from "@/features/admin/reviewParams";
import { ActionForm } from "@/components/forms/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { PageHeader } from "@/components/layout/PageHeader";
import { FilterBar } from "@/components/tables/FilterBar";
import { Pagination } from "@/components/tables/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "จัดการเอกสาร" };

export default async function AdminDocumentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const raw = await searchParams;
  const { query, params } = parseAdminQuery(raw);
  const type = z.enum(["PHOTO", "ID_CARD", "STUDENT_CARD", "OTHER"]).optional().catch(undefined).parse(raw.type || undefined);
  const [{ items, total, page, pageSize }, { universities }] = await Promise.all([listDocumentsAdmin({ ...query, type }), getFilterOptions()]);
  const allParams = { ...params, type };

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดการเอกสาร"
        description="ไฟล์ที่มหาวิทยาลัยอัปโหลด (รูปถ่ายและเอกสารประกอบ) — จัดเก็บแบบ private และเปิดดูได้เฉพาะผู้มีสิทธิ์"
        breadcrumbs={[{ label: "จัดการเอกสาร" }]}
      />
      <section className="card">
        <FilterBar
          basePath="/backend/admin/documents"
          values={allParams}
          searchPlaceholder="ค้นหาชื่อเจ้าของเอกสาร"
          selects={[
            { name: "university", label: "มหาวิทยาลัย", options: universities.map((u) => ({ value: u.id, label: u.nameTh })) },
            { name: "type", label: "ประเภท", options: Object.entries(DOCUMENT_TYPE_LABEL).map(([v, l]) => ({ value: v, label: l })) },
          ]}
        />
        {items.length === 0 ? (
          <EmptyState icon={<FileText size={30} />} title="ยังไม่มีเอกสาร" description="เอกสารจะปรากฏเมื่อมหาวิทยาลัยอัปโหลดรูปถ่ายหรือเอกสารของนักกีฬา/ผู้ควบคุมทีม" />
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>ไฟล์</th>
                  <th>ประเภท</th>
                  <th>เจ้าของ</th>
                  <th>มหาวิทยาลัย</th>
                  <th className="num">ขนาด</th>
                  <th>วันที่อัปโหลด</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {items.map((d) => (
                  <tr key={d.id}>
                    <td data-label="ไฟล์">
                      <div className="cell-title">{d.originalName}</div>
                      <div className="cell-sub">{d.mimeType}</div>
                    </td>
                    <td data-label="ประเภท">
                      <span className="badge badge-plain">{DOCUMENT_TYPE_LABEL[d.type as DocumentTypeKey]}</span>
                    </td>
                    <td data-label="เจ้าของ">{d.person ? fullName(d.person) : "-"}</td>
                    <td data-label="มหาวิทยาลัย">{d.university.shortName}</td>
                    <td data-label="ขนาด" className="num">{(d.sizeBytes / 1024).toFixed(0)} KB</td>
                    <td data-label="วันที่" className="nowrap small">
                      {formatThaiDate(d.createdAt, true)} <span className="cell-sub">({d.uploadedBy?.username ?? "-"})</span>
                    </td>
                    <td className="text-right" data-label="">
                      <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                        <a href={`/api/files/${d.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                          <ExternalLink size={14} /> เปิด
                        </a>
                        <ActionForm action={deleteDocumentAction}>
                          <input type="hidden" name="id" value={d.id} />
                          <ConfirmButton className="btn btn-danger btn-sm btn-icon" title="ลบเอกสาร" message={`ต้องการลบไฟล์ ${d.originalName} ใช่หรือไม่?`} confirmText="ลบเอกสาร">
                            <Trash2 size={14} />
                          </ConfirmButton>
                        </ActionForm>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination basePath="/backend/admin/documents" params={allParams} page={page} pageSize={pageSize} total={total} />
      </section>
    </>
  );
}
