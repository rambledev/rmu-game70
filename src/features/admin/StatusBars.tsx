import { formatNumber, type ReviewStatusKey } from "@/lib/labels";

const COLOR: Record<ReviewStatusKey, string> = {
  APPLIED: "var(--c-primary-500)",
  DRAFT: "#a9b8ad",
  SUBMITTED: "var(--c-info)",
  PENDING: "var(--c-warning)",
  APPROVED: "var(--c-success)",
  REJECTED: "var(--c-danger)",
  REVISION_REQUIRED: "var(--c-gold-400)",
};

/** Horizontal bar breakdown by review status (pure CSS, no chart library). */
export function StatusBars({ data }: { data: { status: ReviewStatusKey; label: string; value: number }[] }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div style={{ display: "flex", height: 12, borderRadius: 99, overflow: "hidden", background: "var(--c-neutral-bg)" }} aria-hidden="true">
        {data.map((d) => (d.value > 0 ? <div key={d.status} style={{ width: `${(d.value / Math.max(total, 1)) * 100}%`, background: COLOR[d.status] }} /> : null))}
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {data.map((d) => (
          <li key={d.status} style={{ display: "grid", gridTemplateColumns: "130px 1fr 56px", alignItems: "center", gap: 10 }}>
            <span className="small row" style={{ gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: COLOR[d.status], display: "inline-block" }} />
              {d.label}
            </span>
            <span style={{ height: 6, background: "var(--c-neutral-bg)", borderRadius: 99, overflow: "hidden" }}>
              <span style={{ display: "block", width: `${(d.value / max) * 100}%`, height: "100%", background: COLOR[d.status] }} />
            </span>
            <span className="small text-right" style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
              {formatNumber(d.value)}
            </span>
          </li>
        ))}
      </ul>
      <span className="small muted">รวม {formatNumber(total)} รายการ</span>
    </div>
  );
}
