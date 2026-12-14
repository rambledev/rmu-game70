import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, Home } from "lucide-react";
import styles from "./PageHeader.module.css";

export interface Crumb {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  breadcrumbs?: Crumb[];
  actions?: ReactNode;
  homeHref?: string;
}

export function PageHeader({ title, description, breadcrumbs = [], actions, homeHref = "/backend/dashboard" }: PageHeaderProps) {
  return (
    <div className={styles.wrap}>
      <nav aria-label="breadcrumb" className={styles.breadcrumb}>
        <ol>
          <li>
            <Link href={homeHref} aria-label="หน้าหลัก">
              <Home size={14} />
            </Link>
          </li>
          {breadcrumbs.map((c, i) => (
            <li key={`${c.label}-${i}`}>
              <ChevronRight size={14} aria-hidden="true" className={styles.sep} />
              {c.href && i < breadcrumbs.length - 1 ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
            </li>
          ))}
        </ol>
      </nav>
      <div className={styles.titleRow}>
        <div className={styles.titleBlock}>
          <h1>{title}</h1>
          {description && <p className={styles.description}>{description}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}
