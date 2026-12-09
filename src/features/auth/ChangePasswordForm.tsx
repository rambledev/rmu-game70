"use client";

import { KeyRound } from "lucide-react";
import { ActionForm } from "@/components/forms/ActionForm";
import { InputField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { changePasswordAction } from "@/features/auth/actions";

export function ChangePasswordForm() {
  return (
    <ActionForm action={changePasswordAction} className="stack" id="change-password-form">
      <InputField label="รหัสผ่านปัจจุบัน" name="currentPassword" type="password" autoComplete="current-password" required />
      <InputField
        label="รหัสผ่านใหม่"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        required
        hint="อย่างน้อย 10 ตัวอักษร ประกอบด้วยตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก และตัวเลข"
      />
      <InputField label="ยืนยันรหัสผ่านใหม่" name="confirmPassword" type="password" autoComplete="new-password" required />
      <SubmitButton className="btn btn-primary btn-block">
        <KeyRound size={18} /> บันทึกรหัสผ่านใหม่
      </SubmitButton>
    </ActionForm>
  );
}
