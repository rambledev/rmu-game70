import { REVIEW_STATUS_LABEL, type ReviewStatusKey } from "@/lib/labels";

const TONE: Record<ReviewStatusKey, string> = {
  APPLIED: "badge-primary",
  DRAFT: "",
  SUBMITTED: "badge-info",
  PENDING: "badge-warning",
  APPROVED: "badge-success",
  REJECTED: "badge-danger",
  REVISION_REQUIRED: "badge-gold",
};

export function StatusBadge({ status }: { status: ReviewStatusKey }) {
  return <span className={`badge ${TONE[status]}`}>{REVIEW_STATUS_LABEL[status]}</span>;
}

export function OpenBadge({ open }: { open: boolean }) {
  return <span className={`badge ${open ? "badge-success" : "badge-danger"}`}>{open ? "เปิดรับสมัคร" : "ปิดรับสมัคร"}</span>;
}
