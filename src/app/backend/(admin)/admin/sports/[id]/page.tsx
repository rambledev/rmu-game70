import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, Power, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL } from "@/lib/labels";
import { getSportAdmin } from "@/services/admin/sport-admin.service";
import { deleteEventAction, deleteSportAction, saveSportAction, toggleEventAction } from "@/features/admin/actions";
import { SportForm } from "@/features/admin/SportForms";
import { ToggleButton } from "@/features/admin/CredentialDialog";
import { ActionForm } from "@/components/forms/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { PageHeader } from "@/components/layout/PageHeader";
import { OpenBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "จัดการชนิดกีฬา" };

export default async function AdminSportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const sport = await getSportAdmin(id);
  if (!sport) notFound();
  const totalEntries = sport.events.reduce((n, e) => n + e._count.entries, 0);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title={sport.nameTh}
        description={`${sport.code} · ${sport.events.length} รายการแข่งขัน`}
        breadcrumbs={[{ label: "จัดการชนิดกีฬา", href: "/backend/admin/sports" }, { label: sport.nameTh }]}
        actions={
          totalEntries === 0 && (
            <ActionForm action={deleteSportAction}>
              <input type="hidden" name="id" value={sport.id} />
              <ConfirmButton title="ลบชนิดกีฬา" message={`ต้องการลบ ${sport.nameTh} และรายการแข่งขันทั้งหมดในชนิดกีฬานี้ใช่หรือไม่?`} confirmText="ลบชนิดกีฬา">
                <Trash2 size={16} /> ลบชนิดกีฬา
              </ConfirmButton>
            </ActionForm>
          )
        }
      />
      <div className="stack" style={{ gap: 20 }}>
        <section className="card">
          <div className="card-header">
            <h2>รายการแข่งขันย่อย</h2>
            <Link href={`/backend/admin/events/new?sport=${sport.id}`} className="btn btn-primary btn-sm">
              <Plus size={15} /> เพิ่มรายการ
            </Link>
          </div>
          {sport.events.length === 0 ? (
            <EmptyState title="ยังไม่มีรายการแข่งขัน" />
          ) : (
            <div className="table-wrap">
              <table className="table table-stack">
                <thead>
                  <tr>
                    <th>รหัส</th>
                    <th>รายการ</th>
                    <th>เพศ / รูปแบบ</th>
                    <th>จำนวนนักกีฬา</th>
                    <th>อายุ</th>
                    <th className="num">มหาวิทยาลัยส่ง</th>
                    <th>สถานะ</th>
                    <th className="text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {sport.events.map((e) => (
                    <tr key={e.id}>
                      <td data-label="รหัส" className="mono">{e.code}</td>
                      <td data-label="รายการ" className="cell-title">{e.nameTh}</td>
                      <td data-label="เพศ / รูปแบบ">
                        {EVENT_GENDER_LABEL[e.gender]} · {EVENT_FORMAT_LABEL[e.format]}
                      </td>
                      <td data-label="จำนวน">
                        {e.minAthletes === e.maxAthletes ? e.minAthletes : `${e.minAthletes}–${e.maxAthletes}`} คน
                      </td>
                      <td data-label="อายุ">{e.minAge || e.maxAge ? `${e.minAge ?? "-"} ถึง ${e.maxAge ?? "-"}` : "ไม่กำหนด"}</td>
                      <td data-label="ส่งแล้ว" className="num">{e._count.entries}</td>
                      <td data-label="สถานะ">
                        <OpenBadge open={e.isOpen} />
                      </td>
                      <td className="text-right" data-label="">
                        <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                          <Link href={`/backend/admin/events/${e.id}`} className="btn btn-sm btn-icon" aria-label="แก้ไข" title="แก้ไข">
                            <Pencil size={14} />
                          </Link>
                          <ToggleButton action={toggleEventAction} id={e.id} className="btn btn-sm btn-icon">
                            <Power size={14} aria-label={e.isOpen ? "ปิดรับสมัคร" : "เปิดรับสมัคร"} />
                          </ToggleButton>
                          {e._count.entries === 0 && (
                            <ActionForm action={deleteEventAction}>
                              <input type="hidden" name="id" value={e.id} />
                              <ConfirmButton className="btn btn-danger btn-sm btn-icon" title="ลบรายการแข่งขัน" message={`ต้องการลบรายการ ${e.nameTh} ใช่หรือไม่?`} confirmText="ลบ">
                                <Trash2 size={14} />
                              </ConfirmButton>
                            </ActionForm>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <SportForm action={saveSportAction.bind(null, sport.id)} defaults={sport} cancelHref="/backend/admin/sports" />
      </div>
    </>
  );
}
