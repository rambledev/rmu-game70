import type { Metadata } from "next";
import { Download, FileSpreadsheet } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { formatNumber } from "@/lib/labels";
import { getSportSummary } from "@/services/admin/report.service";
import { getAdminDashboard } from "@/services/dashboard.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { DownloadLink } from "@/components/ui/DownloadLink";

export const metadata: Metadata = { title: "รายงาน" };

const EXPORTS = [
  { type: "entries", title: "รายการแข่งขันที่ส่ง", desc: "ทุกมหาวิทยาลัย พร้อมสถานะและจำนวนผู้สมัคร" },
  { type: "athletes", title: "รายชื่อนักกีฬา", desc: "รายบุคคล/รายการ (เลขบัตรแสดงแบบปกปิด)" },
  { type: "officials", title: "ผู้ควบคุมทีม / ผู้ฝึกสอน", desc: "แยกตามชนิดกีฬาและตำแหน่ง" },
  { type: "sports", title: "สรุปรายชนิดกีฬา", desc: "จำนวนมหาวิทยาลัย รายการ และนักกีฬา" },
  { type: "accounts", title: "บัญชีผู้ใช้งาน", desc: "สถานะบัญชีและการเข้าใช้งาน (ไม่มีรหัสผ่าน)" },
];

export default async function AdminReportsPage() {
  await requireAdmin();
  const [summary, dash] = await Promise.all([getSportSummary(), getAdminDashboard()]);

  return (
    <>
      <PageHeader homeHref="/backend/admin" title="รายงาน" description="สรุปข้อมูลการลงทะเบียนและดาวน์โหลดรายงานเป็นไฟล์ CSV (เปิดได้ด้วย Excel)" breadcrumbs={[{ label: "รายงาน" }]} />
      <div className="stack" style={{ gap: 20 }}>
        <div className="grid grid-3">
          {EXPORTS.map((e) => (
            <DownloadLink key={e.type} href={`/api/admin/export/${e.type}`} className="card card-pad row" style={{ gap: 14, flexWrap: "nowrap", textDecoration: "none", color: "inherit" }}>
              <span style={{ width: 44, height: 44, borderRadius: 12, display: "grid", placeItems: "center", background: "var(--c-success-bg)", color: "var(--c-success)", flexShrink: 0 }}>
                <FileSpreadsheet size={22} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="cell-title" style={{ display: "block" }}>
                  {e.title}
                </span>
                <span className="small muted">{e.desc}</span>
              </span>
              <Download size={18} color="var(--c-primary-500)" />
            </DownloadLink>
          ))}
        </div>

        <section className="card">
          <div className="card-header">
            <h2>สรุปรายชนิดกีฬา</h2>
          </div>
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>ชนิดกีฬา</th>
                  <th className="num">รายการย่อย</th>
                  <th className="num">มหาวิทยาลัยที่ส่ง</th>
                  <th className="num">รายการที่ส่ง</th>
                  <th className="num">อนุมัติแล้ว</th>
                  <th className="num">นักกีฬา</th>
                  <th className="num">ผู้ควบคุมทีม</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((s) => (
                  <tr key={s.id}>
                    <td data-label="ชนิดกีฬา">
                      <span className="cell-title">{s.nameTh}</span> <span className="cell-sub">{s.code}</span>
                    </td>
                    <td data-label="รายการย่อย" className="num">{s.eventCount}</td>
                    <td data-label="มหาวิทยาลัย" className="num">{s.universities}</td>
                    <td data-label="ส่ง" className="num">{s.entries}</td>
                    <td data-label="อนุมัติ" className="num">{s.approvedEntries}</td>
                    <td data-label="นักกีฬา" className="num">{formatNumber(s.athletes)}</td>
                    <td data-label="ผู้ควบคุมทีม" className="num">{s.officials}</td>
                  </tr>
                ))}
                <tr>
                  <td className="cell-title" data-label="">รวม</td>
                  <td className="num cell-title" data-label="รายการย่อย">{summary.reduce((n, s) => n + s.eventCount, 0)}</td>
                  <td className="num" data-label="มหาวิทยาลัย">{dash.universities}</td>
                  <td className="num cell-title" data-label="ส่ง">{summary.reduce((n, s) => n + s.entries, 0)}</td>
                  <td className="num cell-title" data-label="อนุมัติ">{summary.reduce((n, s) => n + s.approvedEntries, 0)}</td>
                  <td className="num cell-title" data-label="นักกีฬา">{formatNumber(summary.reduce((n, s) => n + s.athletes, 0))}</td>
                  <td className="num cell-title" data-label="ผู้ควบคุมทีม">{summary.reduce((n, s) => n + s.officials, 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
