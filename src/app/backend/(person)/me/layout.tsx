import type { ReactNode } from "react";
import { requirePerson } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { AppShell, type NavGroup } from "@/components/layout/AppShell";
import { logoutAction } from "@/features/auth/actions";
import { FOLLOW_NAV } from "../nav";

const NAV: NavGroup[] = [
  {
    title: "ของฉัน",
    items: [
      { href: "/backend/me", label: "ข้อมูลส่วนตัว", icon: "profile" },
      { href: "/backend/me/matches", label: "โปรแกรมและผลการแข่งขัน", icon: "calendar" },
    ],
  },
  FOLLOW_NAV,
];

export default async function AthleteLayout({ children }: { children: ReactNode }) {
  const { user } = await requirePerson("ATHLETE");
  return (
    <AppShell nav={NAV} variant="university" user={{ displayName: user.displayName, roleLabel: ROLE_LABEL[user.role], orgName: user.universityName ?? "-" }} logoutAction={logoutAction}>
      {children}
    </AppShell>
  );
}
