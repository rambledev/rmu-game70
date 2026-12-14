"use client";

import Link from "next/link";
import { Save, X } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { InputField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";

interface Props {
  action: FormAction<{ redirectTo: string }>;
  defaults?: { code: string; nameTh: string; nameEn: string | null; shortName: string; province: string; isActive: boolean };
}

export function UniversityForm({ action, defaults }: Props) {
  return (
    <ActionForm action={action} className="card">
      <div className="card-body form-grid">
        <InputField label="รหัสมหาวิทยาลัย" name="code" required defaultValue={defaults?.code} placeholder="UNI012" className="" />
        <InputField label="ชื่อย่อ" name="shortName" required defaultValue={defaults?.shortName} placeholder="มรม." />
        <InputField label="ชื่อมหาวิทยาลัย (ไทย)" name="nameTh" required defaultValue={defaults?.nameTh} className="span-2" />
        <InputField label="ชื่อมหาวิทยาลัย (อังกฤษ)" name="nameEn" defaultValue={defaults?.nameEn ?? ""} className="span-2" />
        <InputField label="จังหวัด" name="province" required defaultValue={defaults?.province} />
        <div className="field" style={{ justifyContent: "flex-end" }}>
          <label className="switch">
            <input type="checkbox" name="isActive" defaultChecked={defaults?.isActive ?? true} />
            <span className="switch-track" />
            <span>เปิดใช้งาน</span>
          </label>
        </div>
      </div>
      <div className="card-footer form-actions">
        <Link href="/backend/admin/universities" className="btn">
          <X size={16} /> ยกเลิก
        </Link>
        <SubmitButton>
          <Save size={16} /> บันทึก
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
