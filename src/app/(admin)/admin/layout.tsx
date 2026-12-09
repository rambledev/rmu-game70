import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { AppShell, type NavGroup } from "@/components/layout/AppShell";
import { logoutAction } from "@/features/auth/actions";

const NAV: NavGroup[] = [
  { items: [{ href: "/admin", label: "แดชบอร์ด", icon: "dashboard", exact: true }] },
  {
    title: "ข้อมูลหลัก",
    items: [
      { href: "/admin/universities", label: "จัดการมหาวิทยาลัย", icon: "universities" },
      { href: "/admin/coordinators", label: "กำหนดผู้ประสานงานมหาวิทยาลัย", icon: "coordinators" },
      { href: "/admin/users", label: "จัดการบัญชีผู้ใช้งาน", icon: "accounts" },
      { href: "/admin/sports", label: "จัดการชนิดกีฬา", icon: "sports" },
      { href: "/admin/events", label: "จัดการรายการแข่งขัน", icon: "events" },
      { href: "/admin/venues", label: "จัดการสนามแข่งขัน", icon: "venues" },
    ],
  },
  {
    title: "การตรวจสอบ",
    items: [
      { href: "/admin/entries", label: "ตรวจสอบการส่งกีฬา", icon: "reviewEntries" },
      { href: "/admin/athletes", label: "ตรวจสอบนักกีฬา", icon: "reviewAthletes" },
      { href: "/admin/officials", label: "ตรวจสอบผู้ควบคุมทีม", icon: "reviewOfficials" },
      { href: "/admin/documents", label: "จัดการเอกสาร", icon: "documents" },
    ],
  },
  {
    title: "การแข่งขัน",
    separated: true,
    items: [
      { href: "/admin/competitions", label: "จัดตารางการแข่งขัน", icon: "schedule" },
      { href: "/admin/schedule", label: "ตารางแข่งขัน", icon: "calendar" },
      { href: "/livescore", label: "บันทึกผล (Livescore)", icon: "scoring" },
      { href: "/results", label: "Match Result / ผลหลังจบเกม", icon: "results" },
      { href: "/admin/rules", label: "กำหนดกติกาการชนะ", icon: "rules" },
      { href: "/admin/streams", label: "จัดการถ่ายทอดสด", icon: "streams" },
      { href: "/admin/medals", label: "กำหนดเหรียญรางวัล", icon: "medals" },
      { href: "/live", label: "ผลการแข่งขันสด", icon: "live" },
    ],
  },
  {
    title: "ระบบ",
    items: [
      { href: "/admin/reports", label: "รายงาน", icon: "reports" },
      { href: "/admin/settings", label: "System Settings", icon: "settings" },
    ],
  },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  return (
    <AppShell nav={NAV} variant="admin" user={{ displayName: user.displayName, roleLabel: ROLE_LABEL[user.role], orgName: "TAKSILA GAMES 2027 · ส่วนกลาง" }} logoutAction={logoutAction}>
      {children}
    </AppShell>
  );
}
