import type { ReactNode } from "react";
import { requirePerson } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { AppShell, type NavGroup } from "@/components/layout/AppShell";
import { logoutAction } from "@/features/auth/actions";
import { FOLLOW_NAV } from "../nav";

const NAV: NavGroup[] = [{ title: "ผู้จัดการทีม", items: [{ href: "/backend/team", label: "จัดการรายชื่อนักกีฬา", icon: "athletes" }] }, FOLLOW_NAV];

export default async function TeamManagerLayout({ children }: { children: ReactNode }) {
  const { user } = await requirePerson("TEAM_MANAGER");
  return (
    <AppShell nav={NAV} variant="university" user={{ displayName: user.displayName, roleLabel: ROLE_LABEL[user.role], orgName: user.universityName ?? "-" }} logoutAction={logoutAction}>
      {children}
    </AppShell>
  );
}
