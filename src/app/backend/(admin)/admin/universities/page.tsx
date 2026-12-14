import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus, Power } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listUniversities } from "@/services/admin/organization.service";
import { toggleUniversityAction } from "@/features/admin/actions";
import { ToggleButton } from "@/features/admin/CredentialDialog";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "จัดการมหาวิทยาลัย" };

export default async function AdminUniversitiesPage() {
  await requireAdmin();
  const rows = await listUniversities();
  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดการมหาวิทยาลัย"
        description={`มหาวิทยาลัยที่เข้าร่วมการแข่งขัน ${rows.length} แห่ง`}
        breadcrumbs={[{ label: "จัดการมหาวิทยาลัย" }]}
        actions={
          <Link href="/backend/admin/universities/new" className="btn btn-primary">
            <Plus size={16} /> เพิ่มมหาวิทยาลัย
          </Link>
        }
      />
      <section className="card">
        <div className="table-wrap">
          <table className="table table-stack">
            <thead>
              <tr>
                <th>รหัส</th>
                <th>มหาวิทยาลัย</th>
                <th>จังหวัด</th>
                <th className="num">บัญชี</th>
                <th className="num">รายการ</th>
                <th className="num">นักกีฬา</th>
                <th className="num">ผู้ควบคุมทีม</th>
                <th>สถานะ</th>
                <th className="text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td data-label="รหัส" className="mono">{u.code}</td>
                  <td data-label="มหาวิทยาลัย">
                    <div className="cell-title">{u.nameTh}</div>
                    <div className="cell-sub">
                      {u.shortName} · {u.nameEn ?? "-"}
                    </div>
                  </td>
                  <td data-label="จังหวัด">{u.province}</td>
                  <td data-label="บัญชี" className="num">{u._count.users}</td>
                  <td data-label="รายการ" className="num">{u._count.entries}</td>
                  <td data-label="นักกีฬา" className="num">{u._count.registrations}</td>
                  <td data-label="ผู้ควบคุมทีม" className="num">{u._count.officials}</td>
                  <td data-label="สถานะ">
                    <span className={`badge ${u.isActive ? "badge-success" : "badge-danger"}`}>{u.isActive ? "ใช้งาน" : "ปิดใช้งาน"}</span>
                  </td>
                  <td className="text-right" data-label="">
                    <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                      <Link href={`/backend/admin/universities/${u.id}`} className="btn btn-sm">
                        <Pencil size={14} /> แก้ไข
                      </Link>
                      <ToggleButton
                        action={toggleUniversityAction}
                        id={u.id}
                        className={`btn btn-sm ${u.isActive ? "btn-danger" : ""}`}
                        confirm={{
                          title: u.isActive ? "ปิดใช้งานมหาวิทยาลัย" : "เปิดใช้งานมหาวิทยาลัย",
                          message: u.isActive ? `บัญชีทั้งหมดของ ${u.nameTh} จะไม่สามารถเข้าสู่ระบบได้ ต้องการดำเนินการต่อหรือไม่?` : `ต้องการเปิดใช้งาน ${u.nameTh} ใช่หรือไม่?`,
                        }}
                      >
                        <Power size={14} /> {u.isActive ? "ปิด" : "เปิด"}
                      </ToggleButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
