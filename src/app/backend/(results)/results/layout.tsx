import type { ReactNode } from "react";
import { isAdminRole, requireResultStaff } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { AppShell, type NavGroup } from "@/components/layout/AppShell";
import { logoutAction } from "@/features/auth/actions";

export default async function ResultsLayout({ children }: { children: ReactNode }) {
  const user = await requireResultStaff();
  const nav: NavGroup[] = [
    {
      items: [
        { href: "/backend/results", label: "Match Result", icon: "results" },
        { href: "/backend/live/results", label: "ผลที่เผยแพร่ (สาธารณะ)", icon: "live" },
      ],
    },
    ...(isAdminRole(user.role) ? [{ separated: true, items: [{ href: "/backend/admin", label: "กลับหน้าผู้ดูแลระบบ", icon: "dashboard" as const }] }] : []),
  ];
  return (
    <AppShell nav={nav} variant="university" user={{ displayName: user.displayName, roleLabel: ROLE_LABEL[user.role], orgName: "ฝ่ายผลการแข่งขัน" }} logoutAction={logoutAction}>
      {children}
    </AppShell>
  );
}
