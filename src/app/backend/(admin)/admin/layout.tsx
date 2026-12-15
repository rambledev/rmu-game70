import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { AppShell, type NavGroup } from "@/components/layout/AppShell";
import { logoutAction } from "@/features/auth/actions";

const NAV: NavGroup[] = [
  { items: [{ href: "/backend/admin", label: "แดชบอร์ด", icon: "dashboard", exact: true }] },
  {
    title: "ข้อมูลหลัก",
    items: [
      { href: "/backend/admin/universities", label: "จัดการมหาวิทยาลัย", icon: "universities" },
      { href: "/backend/admin/coordinators", label: "กำหนดผู้ประสานงานมหาวิทยาลัย", icon: "coordinators" },
      { href: "/backend/admin/users", label: "จัดการบัญชีผู้ใช้งาน", icon: "accounts" },
      { href: "/backend/admin/sports", label: "จัดการชนิดกีฬา", icon: "sports" },
      { href: "/backend/admin/events", label: "จัดการรายการแข่งขัน", icon: "events" },
      { href: "/backend/admin/venues", label: "จัดการสนามแข่งขัน", icon: "venues" },
    ],
  },
  {
    title: "การตรวจสอบ",
    items: [
      { href: "/backend/admin/entries", label: "ตรวจสอบการส่งกีฬา", icon: "reviewEntries" },
      { href: "/backend/admin/athletes", label: "ตรวจสอบนักกีฬา", icon: "reviewAthletes" },
      { href: "/backend/admin/officials", label: "ตรวจสอบผู้ควบคุมทีม", icon: "reviewOfficials" },
      { href: "/backend/admin/documents", label: "จัดการเอกสาร", icon: "documents" },
    ],
  },
  {
    title: "การแข่งขัน",
    separated: true,
    items: [
      { href: "/backend/admin/competitions", label: "จัดตารางการแข่งขัน", icon: "schedule" },
      { href: "/backend/admin/schedule", label: "ตารางแข่งขัน", icon: "calendar" },
      { href: "/backend/livescore", label: "บันทึกผล (Livescore)", icon: "scoring" },
      { href: "/backend/results", label: "Match Result / ผลหลังจบเกม", icon: "results" },
      { href: "/backend/admin/rules", label: "กำหนดกติกาการชนะ", icon: "rules" },
      { href: "/backend/admin/streams", label: "จัดการถ่ายทอดสด", icon: "streams" },
      { href: "/backend/admin/medals", label: "กำหนดเหรียญรางวัล", icon: "medals" },
      { href: "/backend/live", label: "ผลการแข่งขันสด", icon: "live" },
    ],
  },
  {
    title: "หน้าแรกเว็บไซต์",
    separated: true,
    items: [{ href: "/backend/admin/news", label: "จัดการข่าว", icon: "news" }],
  },
  {
    title: "ระบบ",
    items: [
      { href: "/backend/admin/reports", label: "รายงาน", icon: "reports" },
      { href: "/backend/admin/settings", label: "System Settings", icon: "settings" },
    ],
  },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  return (
    <AppShell nav={NAV} variant="admin" user={{ displayName: user.displayName, roleLabel: ROLE_LABEL[user.role], orgName: "TAKASILA GAMES 2027 · ส่วนกลาง" }} logoutAction={logoutAction}>
      {children}
    </AppShell>
  );
}
