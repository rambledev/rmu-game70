import type { CSSProperties } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatNumber } from "@/lib/labels";

interface PaginationProps {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
}

function hrefFor(basePath: string, params: Record<string, string | undefined>, page: number) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== "page") sp.set(k, v);
  if (page > 1) sp.set("page", String(page));
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function Pagination({ basePath, params, page, pageSize, total }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const windowPages = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1);

  return (
    <div className="row-between" style={{ padding: "12px 22px", borderTop: "1px solid var(--c-border)" }}>
      <span className="small muted">
        แสดง {formatNumber(from)}–{formatNumber(to)} จาก {formatNumber(total)} รายการ
      </span>
      {pages > 1 && (
        <nav aria-label="เปลี่ยนหน้า" className="row" style={{ "--gap": "6px" } as CSSProperties}>
          {page > 1 ? (
            <Link className="btn btn-sm" href={hrefFor(basePath, params, page - 1)} aria-label="หน้าก่อนหน้า">
              <ChevronLeft size={16} />
            </Link>
          ) : (
            <span className="btn btn-sm" aria-disabled="true">
              <ChevronLeft size={16} />
            </span>
          )}
          {windowPages.map((p, i) => (
            <span key={p} className="row" style={{ "--gap": "6px" } as CSSProperties}>
              {i > 0 && windowPages[i - 1] !== p - 1 && <span className="muted">…</span>}
              <Link className={`btn btn-sm ${p === page ? "btn-primary" : ""}`} href={hrefFor(basePath, params, p)} aria-current={p === page ? "page" : undefined}>
                {p}
              </Link>
            </span>
          ))}
          {page < pages ? (
            <Link className="btn btn-sm" href={hrefFor(basePath, params, page + 1)} aria-label="หน้าถัดไป">
              <ChevronRight size={16} />
            </Link>
          ) : (
            <span className="btn btn-sm" aria-disabled="true">
              <ChevronRight size={16} />
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
