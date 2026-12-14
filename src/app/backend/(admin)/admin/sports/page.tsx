import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus, Power } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL } from "@/lib/labels";
import { listSportsAdmin } from "@/services/admin/sport-admin.service";
import { toggleEventAction, toggleSportAction } from "@/features/admin/actions";
import { ToggleButton } from "@/features/admin/CredentialDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { OpenBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = { title: "จัดการชนิดกีฬา" };

export default async function AdminSportsPage() {
  await requireAdmin();
  const sports = await listSportsAdmin();
  const eventTotal = sports.reduce((n, s) => n + s.events.length, 0);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดการชนิดกีฬา"
        description={`ชนิดกีฬา ${sports.length} หมวด · รายการแข่งขันย่อย ${eventTotal} รายการ — จัดกลุ่มตามชนิดกีฬา เรียงตามลำดับที่กำหนด`}
        breadcrumbs={[{ label: "จัดการชนิดกีฬา" }]}
        actions={
          <Link href="/backend/admin/sports/new" className="btn btn-primary">
            <Plus size={16} /> เพิ่มชนิดกีฬา
          </Link>
        }
      />
      <div className="stack">
        {sports.map((s) => {
          const entered = s.events.reduce((n, e) => n + e._count.entries, 0);
          return (
            <section key={s.id} className="card">
              <div className="card-header" style={{ background: "var(--c-primary-50)", borderRadius: "var(--radius-lg) var(--radius-lg) 0 0" }}>
                <div className="row" style={{ gap: 12 }}>
                  <span className="badge badge-primary badge-plain mono">{s.sortOrder}</span>
                  <div>
                    <h2>
                      <Link href={`/backend/admin/sports/${s.id}`} style={{ color: "inherit" }}>
                        {s.nameTh}
                      </Link>
                    </h2>
                    <div className="cell-sub">
                      {s.code} · {s.events.length} รายการย่อย · มหาวิทยาลัยส่ง {entered} รายการ · ผู้ควบคุมทีม {s._count.officials} คน
                    </div>
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <OpenBadge open={s.isOpen} />
                  <Link href={`/backend/admin/events/new?sport=${s.id}`} className="btn btn-sm">
                    <Plus size={14} /> รายการ
                  </Link>
                  <Link href={`/backend/admin/sports/${s.id}`} className="btn btn-sm">
                    <Pencil size={14} /> จัดการ
                  </Link>
                  <ToggleButton action={toggleSportAction} id={s.id} className={`btn btn-sm ${s.isOpen ? "btn-danger" : "btn-success"}`}>
                    <Power size={14} /> {s.isOpen ? "ปิดรับ" : "เปิดรับ"}
                  </ToggleButton>
                </div>
              </div>
              {s.events.length === 0 ? (
                <div className="card-body muted small">ยังไม่มีรายการแข่งขันย่อย</div>
              ) : (
                <div className="table-wrap">
                  <table className="table table-stack">
                    <thead>
                      <tr>
                        <th style={{ width: 60 }}>ลำดับ</th>
                        <th>รายการ</th>
                        <th>เพศ / รูปแบบ</th>
                        <th>จำนวนนักกีฬา</th>
                        <th className="num">มหาวิทยาลัยส่ง</th>
                        <th>สถานะ</th>
                        <th className="text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.events.map((e, i) => (
                        <tr key={e.id}>
                          <td data-label="ลำดับ">{i + 1}</td>
                          <td data-label="รายการ">
                            <div className="cell-title">{e.nameTh}</div>
                            <div className="cell-sub mono">{e.code}</div>
                          </td>
                          <td data-label="เพศ / รูปแบบ">
                            {EVENT_GENDER_LABEL[e.gender]} · {EVENT_FORMAT_LABEL[e.format]}
                          </td>
                          <td data-label="จำนวน">{e.minAthletes === e.maxAthletes ? e.minAthletes : `${e.minAthletes}–${e.maxAthletes}`} คน</td>
                          <td data-label="ส่งแล้ว" className="num">{e._count.entries}</td>
                          <td data-label="สถานะ">
                            <OpenBadge open={e.isOpen} />
                          </td>
                          <td className="text-right" data-label="">
                            <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                              <Link href={`/backend/admin/events/${e.id}`} className="btn btn-sm btn-icon" aria-label={`แก้ไข ${e.nameTh}`} title="แก้ไข">
                                <Pencil size={14} />
                              </Link>
                              <ToggleButton action={toggleEventAction} id={e.id} className="btn btn-sm btn-icon">
                                <Power size={14} aria-label={e.isOpen ? "ปิดรับสมัคร" : "เปิดรับสมัคร"} />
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
          );
        })}
      </div>
    </>
  );
}
