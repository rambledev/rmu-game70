import type { Metadata } from "next";
import Link from "next/link";
import { ImageOff, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listVenues } from "@/services/admin/venue.service";
import { deleteVenueAction } from "@/features/admin/actions";
import { ToggleButton } from "@/features/admin/CredentialDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "จัดการสนามแข่งขัน" };

export default async function AdminVenuesPage() {
  await requireAdmin();
  const rows = await listVenues();
  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดการสนามแข่งขัน"
        description={`สนามและสถานที่แข่งขัน ${rows.length} แห่ง`}
        breadcrumbs={[{ label: "จัดการสนามแข่งขัน" }]}
        actions={
          <Link href="/backend/admin/venues/new" className="btn btn-primary">
            <Plus size={16} /> เพิ่มสนาม
          </Link>
        }
      />
      <section className="card">
        {rows.length === 0 ? (
          <EmptyState icon={<MapPin size={30} />} title="ยังไม่มีสนามแข่งขัน" description="กด “เพิ่มสนาม” เพื่อเริ่มบันทึกข้อมูลสถานที่" />
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th style={{ width: 96 }}>รูป</th>
                  <th>สถานที่</th>
                  <th>ชนิดกีฬา</th>
                  <th>พิกัด</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.id}>
                    <td data-label="รูป">
                      {v.imageKey ? (
                        // eslint-disable-next-line @next/next/no-img-element -- served from private upload storage
                        <img src={`/api/venues/${v.id}/image?v=${v.updatedAt.getTime()}`} alt={v.name} width={80} height={56} style={{ objectFit: "cover", borderRadius: 8 }} />
                      ) : (
                        <span className="muted" title="ยังไม่มีรูป"><ImageOff size={22} /></span>
                      )}
                    </td>
                    <td data-label="สถานที่">
                      <div className="cell-title">{v.name}</div>
                      {v.description && <div className="cell-sub">{v.description}</div>}
                    </td>
                    <td data-label="ชนิดกีฬา">
                      <span className="chip-list">{v.sports.length ? v.sports.map((s) => <span key={s.id} className="chip">{s.nameTh}</span>) : <span className="small muted">-</span>}</span>
                    </td>
                    <td data-label="พิกัด" className="small">
                      {v.latitude != null && v.longitude != null ? (
                        <a href={v.mapUrl ?? `https://www.google.com/maps?q=${v.latitude},${v.longitude}`} target="_blank" rel="noreferrer" className="mono">
                          <MapPin size={13} /> {v.latitude.toFixed(5)}, {v.longitude.toFixed(5)}
                        </a>
                      ) : v.mapUrl ? (
                        <a href={v.mapUrl} target="_blank" rel="noreferrer">
                          <MapPin size={13} /> เปิดแผนที่
                        </a>
                      ) : (
                        <span className="muted">ยังไม่ระบุ</span>
                      )}
                    </td>
                    <td className="text-right" data-label="">
                      <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                        <Link href={`/backend/admin/venues/${v.id}`} className="btn btn-sm">
                          <Pencil size={14} /> แก้ไข
                        </Link>
                        <ToggleButton action={deleteVenueAction} id={v.id} className="btn btn-sm btn-danger" confirm={{ title: "ลบสนามแข่งขัน", message: `ต้องการลบ “${v.name}” ใช่หรือไม่? รูปของสนามจะถูกลบด้วย` }}>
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
