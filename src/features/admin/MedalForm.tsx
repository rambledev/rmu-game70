"use client";

import { Save } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";

type Uni = { id: string; shortName: string; nameTh: string };
const SLOTS = [
  { name: "gold", label: "🥇 เหรียญทอง", color: "#b8860b" },
  { name: "silver", label: "🥈 เหรียญเงิน", color: "#6b7280" },
  { name: "bronze1", label: "🥉 เหรียญทองแดง", color: "#a0522d" },
  { name: "bronze2", label: "🥉 เหรียญทองแดง (ที่ 2 ถ้ามี)", color: "#a0522d" },
] as const;

/** Dropdowns choosing the medal-winning universities of one event. */
export function MedalForm({ action, universities, current, eventName }: { action: FormAction; universities: Uni[]; current: Partial<Record<(typeof SLOTS)[number]["name"], string>>; eventName: string }) {
  return (
    <ActionForm action={action} className="form-grid" id={`medals-${eventName}`}>
      {SLOTS.map((s) => (
        <div key={s.name} className="field">
          <label className="field-label" htmlFor={`${eventName}-${s.name}`} style={{ color: s.color }}>{s.label}</label>
          <select id={`${eventName}-${s.name}`} name={s.name} className="input" defaultValue={current[s.name] ?? ""} aria-label={`${s.label} ${eventName}`}>
            <option value="">— ยังไม่กำหนด —</option>
            {universities.map((u) => (
              <option key={u.id} value={u.id}>{u.shortName} — {u.nameTh}</option>
            ))}
          </select>
          <FieldErrorText name={s.name} />
        </div>
      ))}
      <div className="span-2 form-actions" style={{ justifyContent: "flex-end" }}>
        <SubmitButton className="btn btn-sm btn-primary" pendingText="กำลังบันทึก...">
          <Save size={14} /> บันทึกเหรียญ
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
