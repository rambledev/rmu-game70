import type { Metadata } from "next";
import { History } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { formatThaiDate } from "@/lib/labels";
import { listRecentAudit } from "@/services/admin/report.service";
import { saveSettingsAction } from "@/features/admin/actions";
import { SettingsForm } from "@/features/admin/SettingsForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "System Settings" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [settings, audit] = await Promise.all([getSettings(), listRecentAudit(40)]);
  return (
    <>
      <PageHeader homeHref="/backend/admin" title="System Settings" description="ตั้งค่าประกาศและขนาดไฟล์อัปโหลด" breadcrumbs={[{ label: "System Settings" }]} />
      <div className="stack" style={{ gap: 20 }}>
        <SettingsForm action={saveSettingsAction} defaults={settings} />
        <section className="card">
          <div className="card-header">
            <h2>
              <History size={20} /> ประวัติการใช้งานล่าสุด (Audit Log)
            </h2>
          </div>
          <div className="table-wrap" style={{ maxHeight: 480 }}>
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>เวลา</th>
                  <th>ผู้ใช้</th>
                  <th>หน่วยงาน</th>
                  <th>การกระทำ</th>
                  <th>ข้อมูล</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {audit.map((a) => (
                  <tr key={a.id}>
                    <td data-label="เวลา" className="nowrap small">
                      {formatThaiDate(a.createdAt, true)}
                    </td>
                    <td data-label="ผู้ใช้" className="mono small">
                      {a.user?.username ?? "-"}
                    </td>
                    <td data-label="หน่วยงาน" className="small">
                      {a.university?.shortName ?? "ส่วนกลาง"}
                    </td>
                    <td data-label="การกระทำ">
                      <span className="badge badge-plain mono">{a.action}</span>
                    </td>
                    <td data-label="ข้อมูล" className="small muted">
                      {a.entityType}
                      {a.entityId ? ` · ${a.entityId.slice(0, 8)}` : ""}
                    </td>
                    <td data-label="IP" className="mono small">
                      {a.ipAddress ?? "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
