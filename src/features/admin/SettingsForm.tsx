"use client";

import { Save, Settings } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { InputField, TextareaField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";

interface Props {
  action: FormAction;
  defaults: { announcement: string; maxUploadMb: number };
}

export function SettingsForm({ action, defaults }: Props) {
  return (
    <ActionForm action={action} className="card">
      <div className="card-header">
        <h2>
          <Settings size={20} /> การตั้งค่าระบบ
        </h2>
      </div>
      <div className="card-body form-grid">
        <InputField label="ขนาดไฟล์รูปถ่ายสูงสุด (MB)" name="maxUploadMb" type="number" min={1} max={5} required defaultValue={defaults.maxUploadMb} />
        <TextareaField label="ประกาศบนหน้า Dashboard มหาวิทยาลัย" name="announcement" className="span-2" defaultValue={defaults.announcement} maxLength={1000} />
      </div>
      <div className="card-footer form-actions">
        <SubmitButton>
          <Save size={16} /> บันทึกการตั้งค่า
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
