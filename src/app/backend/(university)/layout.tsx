import type { ReactNode } from "react";
import { requireUniversity } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { AppShell, type NavGroup } from "@/components/layout/AppShell";
import { logoutAction } from "@/features/auth/actions";

const NAV: NavGroup[] = [
  { items: [{ href: "/backend/dashboard", label: "แดชบอร์ด", icon: "dashboard" }] },
  {
    title: "การลงทะเบียน",
    items: [
      { href: "/backend/sports", label: "กีฬาที่เปิดแข่งขัน", icon: "sports" },
      { href: "/backend/applications", label: "ใบสมัครผ่านลิงก์", icon: "reviewEntries" },
      { href: "/backend/athletes", label: "รายชื่อนักกีฬา", icon: "athletes" },
      { href: "/backend/officials", label: "ผู้ควบคุมทีม / ผู้ฝึกสอน", icon: "officials" },
      { href: "/backend/submissions", label: "ตรวจสอบรายการที่ส่ง", icon: "submissions" },
    ],
  },
];

export default async function UniversityLayout({ children }: { children: ReactNode }) {
  const { user } = await requireUniversity();
  return (
    <AppShell
      nav={NAV}
      variant="university"
      user={{ displayName: user.displayName, roleLabel: ROLE_LABEL[user.role], orgName: user.universityName ?? "-" }}
      logoutAction={logoutAction}
    >
      {children}
    </AppShell>
  );
}
