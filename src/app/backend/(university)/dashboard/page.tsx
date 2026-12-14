import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ClipboardList, Hourglass, Megaphone, Trophy, UserCog, Users, Whistle, Briefcase, ArrowRight } from "lucide-react";
import { requireUniversity } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getUniversityDashboard } from "@/services/dashboard.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = { title: "แดชบอร์ด" };

export default async function UniversityDashboardPage() {
  const { user, universityId } = await requireUniversity();
  const [stats, settings] = await Promise.all([getUniversityDashboard(universityId), getSettings()]);

  return (
    <>
      <PageHeader title={user.universityName ?? "แดชบอร์ด"} description="ภาพรวมการลงทะเบียนของมหาวิทยาลัย" breadcrumbs={[{ label: "แดชบอร์ด" }]} />

      <div className="stack" style={{ "--gap": "20px" } as React.CSSProperties}>
        {settings.announcement && (
          <div className="alert alert-info">
            <Megaphone size={18} />
            <span>{settings.announcement}</span>
          </div>
        )}

        {stats.applications > 0 && (
          <Link href="/backend/applications" className="alert alert-info" style={{ textDecoration: "none" }}>
            <Users size={18} />
            <span>
              มีผู้สมัครผ่านลิงก์ (นักกีฬา / ผู้ควบคุมทีม / ผู้ฝึกสอน) รอคัดเลือก <strong>{stats.applications}</strong> คน — คลิกเพื่อคัดเลือกเข้าทีม
            </span>
          </Link>
        )}

        <div className="grid grid-4">
          <StatCard label="ชนิดกีฬาที่เปิดแข่งขัน" value={stats.openSports} icon={<Trophy size={24} />} tone="primary" />
          <StatCard label="รายการแข่งขันที่ส่ง" value={stats.entries} icon={<ClipboardList size={24} />} tone="cyan" />
          <StatCard label="นักกีฬาที่ลงทะเบียน" value={stats.athletes} icon={<Users size={24} />} tone="cyan" />
          <StatCard label="ผู้จัดการทีม" value={stats.managers} icon={<Briefcase size={24} />} tone="primary" />
          <StatCard label="ผู้ควบคุมทีม" value={stats.controllers} icon={<UserCog size={24} />} tone="cyan" />
          <StatCard label="ผู้ฝึกสอน" value={stats.coaches} icon={<Whistle size={24} />} tone="cyan" />
          <StatCard label="รายการรอตรวจสอบ" value={stats.pending} icon={<Hourglass size={24} />} tone="warning" hint="รายการแข่งขัน + นักกีฬา" />
          <StatCard label="รายการอนุมัติแล้ว" value={stats.approved} icon={<CheckCircle2 size={24} />} tone="success" hint="รายการแข่งขัน + นักกีฬา" />
        </div>

        <div className="grid grid-2">
          <section className="card">
            <div className="card-header">
              <h2>รายการที่ต้องดำเนินการ</h2>
              <Link href="/backend/submissions" className="btn btn-sm">
                ดูทั้งหมด <ArrowRight size={14} />
              </Link>
            </div>
            {stats.recentReviews.length === 0 ? (
              <div className="card-body muted">ไม่มีรายการที่ถูกส่งกลับหรือไม่อนุมัติ</div>
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {stats.recentReviews.map((e) => (
                  <li key={e.id} style={{ padding: "12px 22px", borderBottom: "1px solid var(--c-border)" }} className="stack">
                    <div className="row-between">
                      <span className="cell-title">
                        {e.sportEvent.sport.nameTh} · {e.sportEvent.nameTh}
                      </span>
                      <StatusBadge status={e.status} />
                    </div>
                    {e.reviewNote && <span className="small muted">เหตุผล: {e.reviewNote}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <h2>ขั้นตอนการลงทะเบียน</h2>
            </div>
            <ol className="card-body stack" style={{ margin: 0, paddingLeft: 40, "--gap": "10px" } as React.CSSProperties}>
              <li>
                เลือก <Link href="/backend/sports">ชนิดกีฬาและรายการแข่งขัน</Link> ที่ต้องการส่งเข้าร่วม แล้วกดบันทึก
              </li>
              <li>
                ส่ง <Link href="/backend/applications">ลิงก์ลงทะเบียน</Link> ให้นักกีฬาและผู้ควบคุมทีม/ผู้ฝึกสอนสมัครด้วยตนเอง แล้วคัดเลือกเข้าทีม (หรือเพิ่ม <Link href="/backend/athletes">นักกีฬา</Link> เอง)
              </li>
              <li>
                เพิ่ม <Link href="/backend/officials">ผู้จัดการทีม ผู้ควบคุมทีม และผู้ฝึกสอน</Link>
              </li>
              <li>
                ตรวจสอบความครบถ้วน แล้วกด “ส่งรายการ” ที่หน้า <Link href="/backend/submissions">ตรวจสอบรายการที่ส่ง</Link>
              </li>
              <li>ติดตามผลการตรวจสอบจากผู้ดูแลระบบ และแก้ไขตามเหตุผลที่แจ้ง (ถ้ามี)</li>
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
