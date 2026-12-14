import type { ReactNode } from "react";
import { isAdminRole, requireScorer } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { AppShell, type NavGroup } from "@/components/layout/AppShell";
import { logoutAction } from "@/features/auth/actions";

export default async function LivescoreLayout({ children }: { children: ReactNode }) {
  const user = await requireScorer();
  const nav: NavGroup[] = [
    {
      items: [
        { href: "/backend/livescore", label: "บันทึกผลการแข่งขัน", icon: "scoring" },
        { href: "/backend/live", label: "ผลการแข่งขันสด", icon: "live" },
      ],
    },
    ...(isAdminRole(user.role) ? [{ separated: true, items: [{ href: "/backend/admin", label: "กลับหน้าผู้ดูแลระบบ", icon: "dashboard" as const }] }] : []),
  ];
  return (
    <AppShell nav={nav} variant="university" user={{ displayName: user.displayName, roleLabel: ROLE_LABEL[user.role], orgName: "ฝ่ายบันทึกผลการแข่งขัน" }} logoutAction={logoutAction}>
      {children}
    </AppShell>
  );
}
