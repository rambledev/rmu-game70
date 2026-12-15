import type { Metadata } from "next";
import Link from "next/link";
import { ImageOff, Newspaper, Pencil, Plus, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { formatThaiDate } from "@/lib/labels";
import { listNews } from "@/services/admin/news.service";
import { deleteNewsAction } from "@/features/admin/actions";
import { ToggleButton } from "@/features/admin/CredentialDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "จัดการข่าว" };

const CATEGORY_LABEL: Record<string, string> = { PRESS: "ข่าวประชาสัมพันธ์", HIGHLIGHT: "ไฮไลท์การแข่งขัน", ANNOUNCEMENT: "ประกาศคณะกรรมการ" };

export default async function AdminNewsPage() {
  await requireAdmin();
  const rows = await listNews();
  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดการข่าว"
        description={`ข่าวบนหน้าแรกเว็บไซต์ ${rows.length} รายการ (หน้าแรกแสดง 5 ข่าวล่าสุด)`}
        breadcrumbs={[{ label: "จัดการข่าว" }]}
        actions={
          <Link href="/backend/admin/news/new" className="btn btn-primary">
            <Plus size={16} /> เพิ่มข่าว
          </Link>
        }
      />
      <section className="card">
        {rows.length === 0 ? (
          <EmptyState icon={<Newspaper size={30} />} title="ยังไม่มีข่าว" description="กด “เพิ่มข่าว” เพื่อเผยแพร่ข่าวบนหน้าแรก" />
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th style={{ width: 96 }}>รูป</th>
                  <th>หัวข้อข่าว</th>
                  <th>ประเภท</th>
                  <th>วันที่เผยแพร่</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((n) => (
                  <tr key={n.id}>
                    <td data-label="รูป">
                      {n.imageKey ? (
                        // eslint-disable-next-line @next/next/no-img-element -- served from upload storage
                        <img src={`/api/news/${n.id}/image?v=${n.updatedAt.getTime()}`} alt="" width={80} height={56} style={{ objectFit: "cover", borderRadius: 8 }} />
                      ) : (
                        <span className="muted" title="ยังไม่มีรูป"><ImageOff size={22} /></span>
                      )}
                    </td>
                    <td data-label="หัวข้อข่าว">
                      <div className="cell-title">
                        {n.titleTh} {n.isMock && <span className="badge badge-gold">ข่าวตัวอย่าง</span>}
                      </div>
                      <div className="cell-sub">{n.leadTh.length > 120 ? `${n.leadTh.slice(0, 120)}…` : n.leadTh}</div>
                    </td>
                    <td data-label="ประเภท"><span className="chip">{CATEGORY_LABEL[n.category]}</span></td>
                    <td data-label="วันที่เผยแพร่" className="small">{formatThaiDate(n.publishedAt)}</td>
                    <td className="text-right" data-label="">
                      <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                        <Link href={`/backend/admin/news/${n.id}`} className="btn btn-sm">
                          <Pencil size={14} /> แก้ไข
                        </Link>
                        <ToggleButton action={deleteNewsAction} id={n.id} className="btn btn-sm btn-danger" confirm={{ title: "ลบข่าว", message: `ต้องการลบข่าว “${n.titleTh}” ใช่หรือไม่?` }}>
                          <Trash2 size={14} /> ลบ
                        </ToggleButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
