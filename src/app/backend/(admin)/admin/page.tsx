import type { Metadata } from "next";
import Link from "next/link";
import { Building2, ClipboardList, Eye, EyeOff, Flag, Hourglass, ListChecks, ShieldCheck, Trophy, Users, UserCog, CheckCircle2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { formatNumber, formatThaiDate, REVIEW_STATUS_LABEL, REVIEW_STATUSES, type ReviewStatusKey } from "@/lib/labels";
import { getAdminDashboard } from "@/services/dashboard.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBars } from "@/features/admin/StatusBars";
import { ToggleButton } from "@/features/admin/CredentialDialog";
import { toggleHomeMockAction } from "@/features/admin/actions";
import { getHomeShowMock } from "@/lib/settings";

export const metadata: Metadata = { title: "Admin Dashboard" };

export default async function AdminDashboardPage() {
  await requireAdmin();
  const [d, showMock] = await Promise.all([getAdminDashboard(), getHomeShowMock()]);
  const pending = (d.entryByStatus.SUBMITTED ?? 0) + (d.entryByStatus.PENDING ?? 0);
  const maxEntries = Math.max(1, ...d.perUniversity.map((u) => u._count.registrations));

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="ศูนย์ควบคุมการลงทะเบียน"
        description="ภาพรวมการลงทะเบียน TAKASILA GAMES 2027 ทุกมหาวิทยาลัย"
        breadcrumbs={[{ label: "แดชบอร์ด" }]}
        actions={
          <Link href="/backend/admin/entries?status=SUBMITTED" className="btn btn-gold">
            <Flag size={16} /> ตรวจสอบรายการใหม่ ({formatNumber(pending)})
          </Link>
        }
      />
      <div className="stack" style={{ gap: 20 }}>
        <section className="card" aria-labelledby="home-mock-heading">
          <div className="card-body row" style={{ gap: 16, justifyContent: "space-between", flexWrap: "wrap" }}>
            <div className="stack" style={{ gap: 4, minWidth: 260, flex: 1 }}>
              <h2 id="home-mock-heading" style={{ margin: 0 }}>
                ข้อมูลตัวอย่าง (mock) บนหน้าแรก{" "}
                <span className={`badge ${showMock ? "badge-gold" : "badge-success"}`}>{showMock ? "กำลังแสดง" : "ซ่อนอยู่"}</span>
              </h2>
              <p className="small muted" style={{ margin: 0 }}>
                ข้อมูลทดสอบทั้งหมด ได้แก่ ตารางแข่ง ผลการแข่งขัน เหรียญรางวัล ลิงก์ถ่ายทอดสด สนามตัวอย่าง ข่าวตัวอย่าง คลังภาพ ผู้สนับสนุน ข้อมูลติดต่อ และป้าย “ข้อมูลสมมติ”
                {showMock ? " — ปิดก่อนเปิดใช้งานจริง หน้าแรกจะแสดงเฉพาะข้อมูลจริง" : " — หน้าแรกแสดงเฉพาะข้อมูลจริง"}
              </p>
            </div>
            <ToggleButton action={toggleHomeMockAction} id="home_show_mock" className={`btn ${showMock ? "btn-primary" : ""}`} confirm={{ title: showMock ? "ซ่อนข้อมูลตัวอย่าง" : "แสดงข้อมูลตัวอย่าง", message: showMock ? "หน้าแรกจะแสดงเฉพาะข้อมูลจริง ต้องการซ่อนข้อมูลตัวอย่างใช่หรือไม่?" : "หน้าแรกจะแสดงข้อมูลตัวอย่างพร้อมป้าย “ข้อมูลสมมติ” ต้องการแสดงใช่หรือไม่?" }}>
              {showMock ? <><EyeOff size={16} /> ซ่อนข้อมูลตัวอย่าง</> : <><Eye size={16} /> แสดงข้อมูลตัวอย่าง</>}
            </ToggleButton>
          </div>
        </section>

        <div className="grid grid-4">
          <StatCard label="มหาวิทยาลัย" value={d.universities} icon={<Building2 size={24} />} />
          <StatCard label="บัญชีที่ใช้งาน" value={d.activeUsers} icon={<ShieldCheck size={24} />} tone="cyan" />
          <StatCard label="ชนิดกีฬา" value={d.sports} icon={<Trophy size={24} />} tone="cyan" />
          <StatCard label="รายการแข่งขันย่อย" value={d.events} icon={<ListChecks size={24} />} />
          <StatCard label="รายการที่มหาวิทยาลัยส่ง" value={d.entries} icon={<ClipboardList size={24} />} tone="cyan" />
          <StatCard label="นักกีฬา (คน)" value={d.persons} icon={<Users size={24} />} tone="cyan" hint={`${formatNumber(d.regs)} การลงทะเบียน`} />
          <StatCard label="ผู้ควบคุมทีม / ผู้ฝึกสอน" value={d.officials} icon={<UserCog size={24} />} />
          <StatCard label="รายการรอตรวจสอบ" value={pending} icon={<Hourglass size={24} />} tone="warning" />
        </div>

        <div className="grid grid-2">
          <section className="card">
            <div className="card-header">
              <h2>สถานะการส่งรายการแข่งขัน</h2>
            </div>
            <div className="card-body">
              <StatusBars data={REVIEW_STATUSES.map((s) => ({ status: s as ReviewStatusKey, label: REVIEW_STATUS_LABEL[s], value: d.entryByStatus[s] ?? 0 }))} />
            </div>
          </section>
          <section className="card">
            <div className="card-header">
              <h2>สถานะการลงทะเบียนนักกีฬา</h2>
            </div>
            <div className="card-body">
              <StatusBars data={REVIEW_STATUSES.map((s) => ({ status: s as ReviewStatusKey, label: REVIEW_STATUS_LABEL[s], value: d.regByStatus[s] ?? 0 }))} />
            </div>
          </section>
        </div>

        <section className="card">
          <div className="card-header">
            <h2>ความคืบหน้ารายมหาวิทยาลัย</h2>
            <Link href="/backend/admin/reports" className="btn btn-sm">
              ดูรายงาน
            </Link>
          </div>
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>มหาวิทยาลัย</th>
                  <th className="num">รายการที่ส่ง</th>
                  <th style={{ width: "30%" }}>นักกีฬา (การลงทะเบียน)</th>
                  <th className="num">ผู้ควบคุมทีม</th>
                  <th>การเข้าใช้งาน</th>
                </tr>
              </thead>
              <tbody>
                {d.perUniversity.map((u) => {
                  const lastLogin = u.users.map((x) => x.lastLoginAt).filter(Boolean).sort().pop() ?? null;
                  const mustChange = u.users.every((x) => x.mustChangePassword);
                  return (
                    <tr key={u.id}>
                      <td data-label="มหาวิทยาลัย">
                        <Link href={`/backend/admin/entries?university=${u.id}`} className="cell-title">
                          {u.nameTh}
                        </Link>
                        <div className="cell-sub">{u.code}</div>
                      </td>
                      <td data-label="รายการที่ส่ง" className="num">{u._count.entries}</td>
                      <td data-label="นักกีฬา">
                        <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                          <div style={{ flex: 1, height: 8, background: "var(--c-neutral-bg)", borderRadius: 99, overflow: "hidden", minWidth: 60 }}>
                            <div style={{ width: `${(u._count.registrations / maxEntries) * 100}%`, height: "100%", background: "linear-gradient(90deg, var(--c-primary-500), var(--c-cyan))" }} />
                          </div>
                          <span className="nowrap" style={{ fontVariantNumeric: "tabular-nums", minWidth: 32, textAlign: "right" }}>{u._count.registrations}</span>
                        </div>
                      </td>
                      <td data-label="ผู้ควบคุมทีม" className="num">{u._count.officials}</td>
                      <td data-label="การเข้าใช้งาน">
                        {lastLogin ? (
                          <span className="row small" style={{ gap: 4 }}>
                            <CheckCircle2 size={14} color="var(--c-success)" /> {formatThaiDate(lastLogin, true)}
                          </span>
                        ) : (
                          <span className="badge">{mustChange ? "ยังไม่เคยเข้าใช้งาน" : "-"}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
