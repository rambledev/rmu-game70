"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { Modal } from "@/components/ui/Modal";
import { COMPETITION_FORMAT_HINT, COMPETITION_FORMAT_LABEL, COMPETITION_FORMATS, type CompetitionFormatKey } from "@/lib/labels";

interface Props {
  action: FormAction;
  sportName: string;
  current: CompetitionFormatKey[];
}

/** Lets the admin choose which competition formats a sport supports. */
export function SportFormatsButton({ action, sportName, current }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
        <Settings2 size={14} /> รูปแบบที่รองรับ
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`รูปแบบการจัดแข่งขันของ ${sportName}`} width={560}>
        <ActionForm action={action} className="stack" onSuccess={() => setOpen(false)}>
          <p className="small muted">Admin จะเลือกได้เฉพาะรูปแบบที่ติ๊กไว้ เมื่อจัดตารางของรายการย่อยในชนิดกีฬานี้</p>
          {COMPETITION_FORMATS.map((f) => (
            <label key={f} className="checkbox" style={{ alignItems: "flex-start" }}>
              <input type="checkbox" name="formats" value={f} defaultChecked={current.includes(f)} style={{ marginTop: 4 }} />
              <span>
                <strong>{COMPETITION_FORMAT_LABEL[f]}</strong>
                <span className="cell-sub" style={{ display: "block" }}>
                  {COMPETITION_FORMAT_HINT[f]}
                </span>
              </span>
            </label>
          ))}
          <FieldErrorText name="formats" />
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              ยกเลิก
            </button>
            <SubmitButton>บันทึก</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
