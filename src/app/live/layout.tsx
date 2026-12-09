import type { ReactNode } from "react";
import Link from "next/link";
import { LogoMark, LogoWordmark } from "@/components/layout/Logo";
import { LiveRefresher } from "@/features/livescore/LiveRefresher";
import styles from "./live.module.css";

/** Public layout (no login) for the realtime results pages. */
export default function LiveLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.theme}>
      <div className={`${styles.inner} stack`}>
        <header className={`row-between ${styles.header}`} style={{ gap: 12 }}>
          <Link href="/live" className="row" style={{ gap: 12, textDecoration: "none", color: "inherit" }}>
            <LogoMark size={44} />
            <LogoWordmark />
          </Link>
          <nav className={styles.nav} aria-label="เมนูผลการแข่งขัน">
            <Link href="/live" className={styles.pill}>ผลสด</Link>
            <Link href="/live/results" className={styles.pill}>Match Results</Link>
            <Link href="/live/streams" className={styles.pill}>📺 ถ่ายทอดสด</Link>
            <Link href="/live/medals" className={styles.pill}>🏅 ตารางเหรียญ</Link>
            <Link href="/login" className={styles.pill}>เข้าสู่ระบบ</Link>
            <LiveRefresher />
          </nav>
        </header>
        {children}
      </div>
    </div>
  );
}
