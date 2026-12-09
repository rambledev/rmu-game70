"use client";

import { Send, UserPlus } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";

/** Pick one of the university's registered athletes and add them to this entry. */
export function AddAthleteForm({ action, options, label }: { action: FormAction; options: { id: string; label: string }[]; label: string }) {
  if (options.length === 0) return <p className="small muted">ไม่มีนักกีฬาที่เพิ่มได้ (ลงทะเบียนครบแล้ว หรือไม่มีผู้ที่ตรงเงื่อนไขเพศ)</p>;
  return (
    <ActionForm action={action} className="stack" resetOnSuccess>
      <div className="row" style={{ gap: 6 }}>
        <select name="personId" className="select" required style={{ flex: 1, minWidth: 220 }} aria-label={`เลือกนักกีฬาเพิ่มใน ${label}`} defaultValue="">
          <option value="" disabled>— เลือกนักกีฬาที่ลงทะเบียนแล้ว —</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        <SubmitButton className="btn btn-sm btn-primary" pendingText="...">
          <UserPlus size={14} /> เพิ่ม
        </SubmitButton>
      </div>
      <FieldErrorText name="personId" />
    </ActionForm>
  );
}

export function SubmitEntryButton({ action, entryId, count, min }: { action: FormAction; entryId: string; count: number; min: number }) {
  return (
    <ActionForm action={action}>
      <input type="hidden" name="id" value={entryId} />
      <SubmitButton className="btn btn-sm btn-primary" disabled={count < min}>
        <Send size={14} /> ส่งรายชื่อให้ส่วนกลางตรวจสอบ
      </SubmitButton>
    </ActionForm>
  );
}
