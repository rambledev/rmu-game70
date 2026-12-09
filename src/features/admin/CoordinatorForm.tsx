"use client";

import { UserPlus } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { InputField, SelectField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";

/** Pick a university + enter the Google account e-mail of its coordinator. */
export function CoordinatorForm({ action, universities }: { action: FormAction; universities: { id: string; label: string }[] }) {
  return (
    <ActionForm action={action} className="form-grid" resetOnSuccess>
      <SelectField label="มหาวิทยาลัย" name="universityId" required placeholder="— เลือกมหาวิทยาลัย —" options={universities.map((u) => ({ value: u.id, label: u.label }))} />
      <InputField label="อีเมล Google ของผู้ประสานงาน" name="email" type="email" inputMode="email" autoComplete="off" required maxLength={254} placeholder="name@gmail.com" hint="บัญชี Gmail หรืออีเมลมหาวิทยาลัยที่ใช้ Google Workspace" />
      <div className="form-actions" style={{ gridColumn: "1 / -1" }}>
        <SubmitButton>
          <UserPlus size={16} /> เพิ่มผู้ประสานงาน
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
