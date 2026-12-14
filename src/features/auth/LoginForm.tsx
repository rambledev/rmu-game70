"use client";

import { useState } from "react";
import { Eye, EyeOff, LogIn, User, Lock } from "lucide-react";
import { ActionForm } from "@/components/forms/ActionForm";
import { FieldShell } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { loginAction } from "@/features/auth/actions";
import styles from "@/app/backend/(auth)/auth.module.css";

export function LoginForm() {
  const [show, setShow] = useState(false);
  return (
    <ActionForm action={loginAction} className="stack" id="login-form" silentSuccess>
      {(state) => (
        <>
          {state && !state.ok && (
            <div className="alert alert-danger" role="alert">
              {state.message}
            </div>
          )}
          <FieldShell label="ชื่อผู้ใช้ (Username)" name="username" required>
            {({ id, invalid, describedBy }) => (
              <div className={styles.inputIcon}>
                <User size={18} aria-hidden="true" />
                <input id={id} name="username" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} required aria-invalid={invalid} aria-describedby={describedBy} placeholder="เช่น rmu" maxLength={64} />
              </div>
            )}
          </FieldShell>
          <FieldShell label="รหัสผ่าน (Password)" name="password" required>
            {({ id, invalid, describedBy }) => (
              <div className={styles.inputIcon}>
                <Lock size={18} aria-hidden="true" />
                <input id={id} name="password" type={show ? "text" : "password"} className="input" autoComplete="current-password" required aria-invalid={invalid} aria-describedby={describedBy} maxLength={256} />
                <button type="button" className={styles.reveal} onClick={() => setShow((v) => !v)} aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}>
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            )}
          </FieldShell>
          <label className="checkbox">
            <input type="checkbox" name="remember" />
            <span>จดจำการเข้าสู่ระบบ (30 วัน)</span>
          </label>
          <SubmitButton className="btn btn-primary btn-block" pendingText="กำลังตรวจสอบ...">
            <LogIn size={18} /> เข้าสู่ระบบ
          </SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
