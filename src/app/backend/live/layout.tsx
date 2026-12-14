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
          <Link href="/backend/live" className="row" style={{ gap: 12, textDecoration: "none", color: "inherit" }}>
            <LogoMark size={44} />
            <LogoWordmark />
          </Link>
          <nav className={styles.nav} aria-label="เมนูผลการแข่งขัน">
            <Link href="/backend/live" className={styles.pill}>ผลสด</Link>
            <Link href="/backend/live/results" className={styles.pill}>Match Results</Link>
            <Link href="/backend/live/streams" className={styles.pill}>📺 ถ่ายทอดสด</Link>
            <Link href="/backend/live/medals" className={styles.pill}>🏅 ตารางเหรียญ</Link>
            <Link href="/backend/login" className={styles.pill}>เข้าสู่ระบบ</Link>
            <LiveRefresher />
          </nav>
        </header>
        {children}
      </div>
    </div>
  );
}
