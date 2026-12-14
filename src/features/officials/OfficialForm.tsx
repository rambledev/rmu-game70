"use client";

import Link from "next/link";
import { BadgeCheck, Save, UserRound, X } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { SelectField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { PersonFields, type PersonDefaults } from "@/features/athletes/PersonFields";
import { POSITION_LABEL, POSITIONS, type PositionKey } from "@/lib/labels";

interface SportOption {
  id: string;
  nameTh: string;
  isOpen: boolean;
  max: number;
  count: number;
}

interface OfficialFormProps {
  action: FormAction<{ redirectTo: string }>;
  sports: SportOption[];
  defaults?: PersonDefaults & { sportId?: string; position?: PositionKey };
  cancelHref: string;
}

export function OfficialForm({ action, sports, defaults, cancelHref }: OfficialFormProps) {
  return (
    <ActionForm action={action} id="official-form" className="stack">
      <section className="card">
        <div className="card-header">
          <h2>
            <BadgeCheck size={20} /> ตำแหน่งและชนิดกีฬา
          </h2>
        </div>
        <div className="card-body form-grid">
          {sports.length === 0 ? (
            <div className="alert alert-warning span-2">
              ยังไม่มีชนิดกีฬาที่ส่งรายการไว้ กรุณา <Link href="/backend/sports">ส่งรายการแข่งขัน</Link> ก่อน
            </div>
          ) : (
            <>
              <SelectField
                label="ชนิดกีฬา"
                name="sportId"
                required
                placeholder="-- เลือกชนิดกีฬา --"
                defaultValue={defaults?.sportId ?? ""}
                options={sports.map((s) => ({
                  value: s.id,
                  label: `${s.nameTh} (${s.count}/${s.max})${s.isOpen ? "" : " - ปิดรับสมัคร"}`,
                  disabled: !s.isOpen || (s.count >= s.max && s.id !== defaults?.sportId),
                }))}
              />
              <SelectField
                label="ตำแหน่ง"
                name="position"
                required
                placeholder="-- เลือกตำแหน่ง --"
                defaultValue={defaults?.position ?? ""}
                options={POSITIONS.map((p) => ({ value: p, label: POSITION_LABEL[p] }))}
              />
            </>
          )}
        </div>
      </section>
      <section className="card">
        <div className="card-header">
          <h2>
            <UserRound size={20} /> ข้อมูลส่วนบุคคล
          </h2>
        </div>
        <div className="card-body">
          <PersonFields defaults={defaults} birthDateRequired={false} />
        </div>
      </section>
      <div className="form-actions">
        <Link href={cancelHref} className="btn">
          <X size={16} /> ยกเลิก
        </Link>
        <SubmitButton disabled={sports.length === 0}>
          <Save size={16} /> บันทึกข้อมูล
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
