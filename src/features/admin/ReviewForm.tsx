"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ClipboardCheck } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { FieldErrorText } from "@/components/forms/Field";

interface ReviewFormProps {
  action: FormAction;
  children: ReactNode;
  /** number of selectable rows rendered in children */
  total: number;
  /** single-record review: children carry a hidden `ids` input, no checkboxes */
  single?: boolean;
  /** decision choices (default: admin review statuses) */
  options?: { value: string; label: string }[];
  hideNote?: boolean;
}

const ADMIN_OPTIONS = [
  { value: "APPROVED", label: "อนุมัติ" },
  { value: "PENDING", label: "รอตรวจสอบ (กำลังตรวจ)" },
  { value: "REVISION_REQUIRED", label: "ส่งกลับเพื่อแก้ไข" },
  { value: "REJECTED", label: "ไม่อนุมัติ" },
];

/**
 * Bulk review: rows rendered by the server include <input type="checkbox" name="ids">.
 * The admin picks a decision (+ reason) and applies it to the checked rows.
 */
export function ReviewForm({ action, children, total, single = false, options = ADMIN_OPTIONS, hideNote = false }: ReviewFormProps) {
  const ref = useRef<HTMLDivElement>(null);
  const uid = useId();
  const [status, setStatus] = useState(options[0].value);
  const [checkedCount, setCheckedCount] = useState(0);
  const count = single ? 1 : checkedCount;
  const needsNote = status === "REJECTED" || status === "REVISION_REQUIRED";

  const boxes = () => Array.from(ref.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"][name="ids"]') ?? []);
  const recount = () => setCheckedCount(boxes().filter((b) => b.checked).length);

  return (
    <ActionForm
      action={action}
      onSuccess={() => {
        boxes().forEach((b) => (b.checked = false));
        setCheckedCount(0);
      }}
    >
      <div className="bulk-bar">
        {!single && (
          <label className="checkbox">
            <input
              type="checkbox"
              aria-label="เลือกทั้งหมดในหน้านี้"
              checked={total > 0 && checkedCount === total}
              onChange={(e) => {
                boxes().forEach((b) => (b.checked = e.target.checked));
                recount();
              }}
            />
            <span className="small">เลือกแล้ว {checkedCount}</span>
          </label>
        )}
        <label className="sr-only" htmlFor={`${uid}-status`}>
          ผลการตรวจสอบ
        </label>
        <select id={`${uid}-status`} name="status" className="select" style={{ width: "auto", minHeight: 36 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {!hideNote && (
          <>
            <label className="sr-only" htmlFor={`${uid}-note`}>
              เหตุผล
            </label>
            <input
              id={`${uid}-note`}
              name="note"
              className="input"
              style={{ flex: "1 1 220px", minHeight: 36 }}
              placeholder={needsNote ? "ระบุเหตุผล (จำเป็น)" : "หมายเหตุ (ถ้ามี)"}
              maxLength={1000}
            />
          </>
        )}
        <SubmitButton className="btn btn-primary btn-sm" disabled={count === 0} pendingText="กำลังบันทึก...">
          <ClipboardCheck size={15} /> บันทึกผล{single ? "" : ` (${count})`}
        </SubmitButton>
        <FieldErrorText name="note" />
      </div>
      <div ref={ref} onChange={recount}>
        {children}
      </div>
    </ActionForm>
  );
}
