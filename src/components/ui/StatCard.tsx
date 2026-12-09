import type { ReactNode } from "react";
import styles from "./StatCard.module.css";
import { formatNumber } from "@/lib/labels";

interface StatCardProps {
  label: string;
  value: number;
  icon: ReactNode;
  tone?: "primary" | "cyan" | "gold" | "success" | "warning" | "danger";
  hint?: string;
}

export function StatCard({ label, value, icon, tone = "primary", hint }: StatCardProps) {
  return (
    <div className={`${styles.card} ${styles[tone]}`}>
      <div className={styles.icon} aria-hidden="true">
        {icon}
      </div>
      <div className={styles.body}>
        <span className={styles.label}>{label}</span>
        <span className={styles.value}>{formatNumber(value)}</span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </div>
    </div>
  );
}
