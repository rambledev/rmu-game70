"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3, Building2, ClipboardCheck, FileText, Flag, LayoutDashboard, ListChecks, LogOut, Medal, Menu, Settings, ShieldCheck,
  Trophy, UserCog, Users, UsersRound, X, KeyRound, CalendarRange, CalendarDays, Radio, Tv, ImageIcon, MapPin, MonitorPlay, Scale, Contact, UserRound, Newspaper,
} from "lucide-react";
import { LogoMark, LogoWordmark } from "@/components/layout/Logo";
import styles from "./AppShell.module.css";
import { ShortNote } from "@/features/short-note/ShortNote";

const ICONS = {
  dashboard: LayoutDashboard,
  sports: Trophy,
  athletes: Users,
  officials: UserCog,
  submissions: ClipboardCheck,
  universities: Building2,
  accounts: ShieldCheck,
  events: ListChecks,
  reviewEntries: Flag,
  reviewAthletes: Medal,
  reviewOfficials: UsersRound,
  documents: FileText,
  reports: BarChart3,
  settings: Settings,
  password: KeyRound,
  schedule: CalendarRange,
  calendar: CalendarDays,
  scoring: Radio,
  live: Tv,
  venues: MapPin,
  streams: MonitorPlay,
  rules: Scale,
  coordinators: Contact,
  profile: UserRound,
  medals: Trophy,
  results: ImageIcon,
  news: Newspaper,
} as const;

export type NavIcon = keyof typeof ICONS;

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  exact?: boolean;
}

export interface NavGroup {
  title?: string;
  items: NavItem[];
  /** draw a divider line above this group */
  separated?: boolean;
}

interface AppShellProps {
  nav: NavGroup[];
  variant: "admin" | "university";
  user: { displayName: string; roleLabel: string; orgName: string };
  logoutAction: () => Promise<void>;
  children: ReactNode;
}

export function AppShell({ nav, variant, user, logoutAction, children }: AppShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  return (
    <div className={`${styles.shell} ${variant === "admin" ? styles.admin : ""}`}>
      <a href="#main" className={styles.skip}>
        ข้ามไปยังเนื้อหาหลัก
      </a>
      <aside className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`} aria-label="เมนูหลัก">
        <div className={styles.brand}>
          <LogoMark size={42} />
          <LogoWordmark />
          <button type="button" className={styles.closeBtn} onClick={() => setOpen(false)} aria-label="ปิดเมนู">
            <X size={20} />
          </button>
        </div>
        <div className={styles.org}>
          <span className={styles.orgLabel}>{variant === "admin" ? "ศูนย์ควบคุมระบบ" : "หน่วยงาน"}</span>
          <span className={styles.orgName}>{user.orgName}</span>
        </div>
        <nav className={styles.nav}>
          {nav.map((group, gi) => (
            <div key={gi} className={`${styles.navGroup} ${group.separated ? styles.separated : ""}`}>
              {group.title && <span className={styles.navTitle}>{group.title}</span>}
              <ul>
                {group.items.map((item) => {
                  const Icon = ICONS[item.icon];
                  const active = isActive(item);
                  return (
                    <li key={item.href}>
                      <Link href={item.href} onClick={() => setOpen(false)} className={`${styles.navLink} ${active ? styles.active : ""}`} aria-current={active ? "page" : undefined}>
                        <Icon size={18} aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className={styles.sidebarFoot}>
          <span>เจ้าภาพ มหาวิทยาลัยราชภัฏมหาสารคาม</span>
        </div>
      </aside>
      {open && <div className={styles.backdrop} onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className={styles.main}>
        <header className={styles.header}>
          <button type="button" className={styles.menuBtn} onClick={() => setOpen(true)} aria-label="เปิดเมนู" aria-expanded={open}>
            <Menu size={22} />
          </button>
          <div className={styles.headerTitle}>
            <span className={styles.headerEvent}>การแข่งขันกีฬามหาวิทยาลัยราชภัฏกลุ่มภาคตะวันออกเฉียงเหนือ</span>
          </div>
          <div className={styles.userBox}>
            <div className={styles.avatar} aria-hidden="true">
              {user.displayName.replace(/^(ผู้ประสานงาน\s*)/, "").slice(0, 1)}
            </div>
            <div className={styles.userText}>
              <span className={styles.userName}>{user.displayName}</span>
              <span className={styles.userRole}>{user.roleLabel}</span>
            </div>
            <Link href="/backend/change-password" className="btn btn-ghost btn-icon" title="เปลี่ยนรหัสผ่าน" aria-label="เปลี่ยนรหัสผ่าน">
              <KeyRound size={18} />
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="btn btn-ghost btn-icon" title="ออกจากระบบ" aria-label="ออกจากระบบ">
                <LogOut size={18} />
              </button>
            </form>
          </div>
        </header>
        <main id="main" className={styles.content}>
          {children}
        </main>
      </div>
      <ShortNote />
    </div>
  );
}
