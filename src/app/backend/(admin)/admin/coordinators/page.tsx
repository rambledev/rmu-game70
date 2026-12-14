import type { Metadata } from "next";
import { Mail, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listCoordinators } from "@/services/admin/coordinator.service";
import { addCoordinatorAction, deleteCoordinatorAction } from "@/features/admin/actions";
import { CoordinatorForm } from "@/features/admin/CoordinatorForm";
import { ToggleButton } from "@/features/admin/CredentialDialog";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "กำหนดผู้ประสานงานมหาวิทยาลัย" };

export default async function CoordinatorsPage() {
  await requireAdmin();
  const universities = await listCoordinators();
  const assigned = universities.filter((u) => u.coordinators.length > 0).length;

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="กำหนดผู้ประสานงานมหาวิทยาลัย"
        description="เลือกมหาวิทยาลัยและกรอกอีเมล Google ของผู้ที่เป็นตัวแทนประสานงานประจำมหาวิทยาลัย"
        breadcrumbs={[{ label: "กำหนดผู้ประสานงานมหาวิทยาลัย" }]}
      />
      <section className="card card-pad stack">
        <h2>เพิ่มผู้ประสานงาน</h2>
        <CoordinatorForm action={addCoordinatorAction} universities={universities.filter((u) => u.isActive).map((u) => ({ id: u.id, label: `${u.shortName} — ${u.nameTh}` }))} />
      </section>
      <section className="card">
        <div className="card-header">
          <h2>รายชื่อผู้ประสานงาน</h2>
          <span className="small muted">กำหนดแล้ว {assigned} จาก {universities.length} มหาวิทยาลัย</span>
        </div>
        <div className="table-wrap">
          <table className="table table-stack">
            <thead>
              <tr>
                <th>มหาวิทยาลัย</th>
                <th>อีเมล Google ผู้ประสานงาน</th>
              </tr>
            </thead>
            <tbody>
              {universities.map((u) => (
                <tr key={u.id}>
                  <td data-label="มหาวิทยาลัย">
                    <strong>{u.shortName}</strong>
                    <div className="cell-sub">{u.nameTh}</div>
                  </td>
                  <td data-label="อีเมล">
                    {u.coordinators.length === 0 ? (
                      <span className="small muted">ยังไม่ได้กำหนด</span>
                    ) : (
                      <ul className="stack" style={{ gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
                        {u.coordinators.map((c) => (
                          <li key={c.id} className="row" style={{ gap: 8 }}>
                            <Mail size={15} aria-hidden="true" style={{ color: "var(--c-primary)" }} />
                            <a href={`mailto:${c.email}`}>{c.email}</a>
                            <ToggleButton action={deleteCoordinatorAction} id={c.id} className="btn btn-sm btn-ghost" confirm={{ title: "ลบผู้ประสานงาน", message: `ต้องการลบ ${c.email} ออกจากผู้ประสานงานของ${u.nameTh} ใช่หรือไม่?` }}>
                              <Trash2 size={14} /> <span className="sr-only">ลบ {c.email}</span>
                            </ToggleButton>
                          </li>
                        ))}
                      </ul>
                    )}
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
