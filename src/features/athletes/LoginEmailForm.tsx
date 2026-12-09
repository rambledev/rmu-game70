"use client";

import { Mail, Save } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";

/** The person's Google account e-mail: lets an athlete / team manager sign in with Google. */
export function LoginEmailForm({ action, email, who }: { action: FormAction; email: string | null; who: string }) {
  return (
    <ActionForm action={action} className="stack" id="login-email">
      <label htmlFor="login-email-input" className="field-label row" style={{ gap: 6 }}>
        <Mail size={15} aria-hidden="true" /> อีเมล Google สำหรับเข้าสู่ระบบ
      </label>
      <div className="row" style={{ gap: 6 }}>
        <input id="login-email-input" name="email" type="email" inputMode="email" className="input" style={{ flex: 1, minWidth: 200 }} defaultValue={email ?? ""} key={email ?? ""} maxLength={254} placeholder="name@gmail.com" aria-describedby="login-email-hint" />
        <SubmitButton className="btn btn-sm btn-primary" pendingText="...">
          <Save size={14} /> บันทึก
        </SubmitButton>
      </div>
      <FieldErrorText name="email" />
      <span id="login-email-hint" className="small muted">
        {email ? `${who}เข้าสู่ระบบด้วย Google ได้ด้วยอีเมลนี้` : `ยังไม่ได้กำหนด — ${who}จะเข้าสู่ระบบได้หลังบันทึกอีเมล Google`} (ลบอีเมลแล้วกดบันทึกเพื่อยกเลิก)
      </span>
    </ActionForm>
  );
}
