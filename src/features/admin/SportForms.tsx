"use client";

import { SCORING_TYPE_LABEL, SCORING_TYPES, type ScoringTypeKey } from "@/lib/competition/scoring";
import Link from "next/link";
import { Save, X } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { InputField, SelectField, TextareaField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL } from "@/lib/labels";

type Redirect = { redirectTo: string };

interface SportDefaults {
  code: string;
  nameTh: string;
  nameEn: string | null;
  description: string | null;
  maxEventsPerAthlete: number | null;
  maxOfficials: number;
  sortOrder: number;
  isOpen: boolean;
}

export function SportForm({ action, defaults, cancelHref }: { action: FormAction<Redirect>; defaults?: SportDefaults; cancelHref: string }) {
  return (
    <ActionForm action={action} className="card">
      <div className="card-header">
        <h2>ข้อมูลชนิดกีฬา</h2>
      </div>
      <div className="card-body form-grid">
        <InputField label="รหัสชนิดกีฬา" name="code" required defaultValue={defaults?.code} placeholder="SP022" />
        <InputField label="ลำดับการแสดงผล" name="sortOrder" type="number" min={0} required defaultValue={defaults?.sortOrder ?? 99} />
        <InputField label="ชื่อชนิดกีฬา (ไทย)" name="nameTh" required defaultValue={defaults?.nameTh} />
        <InputField label="ชื่อชนิดกีฬา (อังกฤษ)" name="nameEn" defaultValue={defaults?.nameEn ?? ""} />
        <InputField
          label="จำนวนรายการสูงสุดต่อนักกีฬา 1 คน"
          name="maxEventsPerAthlete"
          type="number"
          min={0}
          defaultValue={defaults?.maxEventsPerAthlete ?? ""}
          hint="เว้นว่าง = ไม่จำกัด"
        />
        <InputField label="จำนวนผู้ควบคุมทีม/ผู้ฝึกสอนสูงสุดต่อมหาวิทยาลัย" name="maxOfficials" type="number" min={0} required defaultValue={defaults?.maxOfficials ?? 4} />
        <TextareaField label="รายละเอียด / ระเบียบโดยย่อ" name="description" className="span-2" defaultValue={defaults?.description ?? ""} />
        <label className="switch span-2">
          <input type="checkbox" name="isOpen" defaultChecked={defaults?.isOpen ?? true} />
          <span className="switch-track" />
          <span>เปิดรับสมัคร</span>
        </label>
      </div>
      <div className="card-footer form-actions">
        <Link href={cancelHref} className="btn">
          <X size={16} /> ยกเลิก
        </Link>
        <SubmitButton>
          <Save size={16} /> บันทึก
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

interface EventDefaults {
  sportId: string;
  code: string;
  nameTh: string;
  gender: keyof typeof EVENT_GENDER_LABEL;
  format: keyof typeof EVENT_FORMAT_LABEL;
  minAthletes: number;
  maxAthletes: number;
  minAge: number | null;
  maxAge: number | null;
  sortOrder: number;
  scoringType: ScoringTypeKey;
  isOpen: boolean;
}

export function EventForm({
  action, defaults, sports, cancelHref,
}: { action: FormAction<Redirect>; defaults?: Partial<EventDefaults>; sports: { id: string; nameTh: string }[]; cancelHref: string }) {
  return (
    <ActionForm action={action} className="card">
      <div className="card-header">
        <h2>ข้อมูลรายการแข่งขัน</h2>
      </div>
      <div className="card-body form-grid">
        <SelectField label="ชนิดกีฬา" name="sportId" required placeholder="-- เลือกชนิดกีฬา --" defaultValue={defaults?.sportId ?? ""} options={sports.map((s) => ({ value: s.id, label: s.nameTh }))} />
        <InputField label="รหัสรายการ" name="code" required defaultValue={defaults?.code} placeholder="SP005-08" />
        <InputField label="ชื่อรายการแข่งขัน" name="nameTh" required defaultValue={defaults?.nameTh} className="span-2" placeholder="เช่น ทีมชาย, ชายเดี่ยว" />
        <SelectField label="ประเภทเพศ" name="gender" required defaultValue={defaults?.gender ?? "MALE"} options={Object.entries(EVENT_GENDER_LABEL).map(([v, l]) => ({ value: v, label: l }))} />
        <SelectField label="รูปแบบ" name="format" required defaultValue={defaults?.format ?? "TEAM"} options={Object.entries(EVENT_FORMAT_LABEL).map(([v, l]) => ({ value: v, label: l }))} />
        <InputField label="จำนวนนักกีฬาขั้นต่ำ" name="minAthletes" type="number" min={1} required defaultValue={defaults?.minAthletes ?? 1} />
        <InputField label="จำนวนนักกีฬาสูงสุด" name="maxAthletes" type="number" min={1} required defaultValue={defaults?.maxAthletes ?? 1} />
        <InputField label="อายุขั้นต่ำ (ปี)" name="minAge" type="number" min={0} defaultValue={defaults?.minAge ?? ""} hint="เว้นว่าง = ไม่กำหนด" />
        <InputField label="อายุสูงสุด (ปี)" name="maxAge" type="number" min={0} defaultValue={defaults?.maxAge ?? ""} hint="เว้นว่าง = ไม่กำหนด" />
        <InputField label="ลำดับการแสดงผล" name="sortOrder" type="number" min={0} required defaultValue={defaults?.sortOrder ?? 99} />
        <SelectField label="รูปแบบการบันทึกผล (Livescore)" name="scoringType" required defaultValue={defaults?.scoringType ?? "POINTS"} options={SCORING_TYPES.map((v) => ({ value: v, label: SCORING_TYPE_LABEL[v] }))} />
        <div className="field" style={{ justifyContent: "flex-end" }}>
          <label className="switch">
            <input type="checkbox" name="isOpen" defaultChecked={defaults?.isOpen ?? true} />
            <span className="switch-track" />
            <span>เปิดรับสมัคร</span>
          </label>
        </div>
      </div>
      <div className="card-footer form-actions">
        <Link href={cancelHref} className="btn">
          <X size={16} /> ยกเลิก
        </Link>
        <SubmitButton>
          <Save size={16} /> บันทึก
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
