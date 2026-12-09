"use client";

import { useState, type ReactNode } from "react";
import { Copy, KeyRound, ShieldAlert, UserPlus } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Modal } from "@/components/ui/Modal";
import { InputField, SelectField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { useToast } from "@/components/ui/Toast";
import type { Credentials } from "@/features/admin/actions";

function CredentialReveal({ creds, onClose }: { creds: Credentials | null; onClose: () => void }) {
  const toast = useToast();
  return (
    <Modal
      open={creds !== null}
      onClose={onClose}
      title="ข้อมูลเข้าสู่ระบบ (แสดงครั้งเดียว)"
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          บันทึกข้อมูลแล้ว ปิดหน้าต่าง
        </button>
      }
    >
      {creds && (
        <div className="stack">
          <div className="alert alert-warning">
            <ShieldAlert size={18} />
            <span>รหัสผ่านนี้จะแสดงเพียงครั้งเดียว กรุณาส่งให้ผู้ใช้ผ่านช่องทางที่ปลอดภัย ผู้ใช้จะต้องเปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบครั้งแรก</span>
          </div>
          <dl className="dl" style={{ gridTemplateColumns: "120px 1fr" }}>
            <dt>ชื่อผู้ใช้</dt>
            <dd className="mono">{creds.username}</dd>
            <dt>รหัสผ่านชั่วคราว</dt>
            <dd className="mono" style={{ fontSize: "1.1rem" }}>
              {creds.password}
            </dd>
          </dl>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`Username: ${creds.username}\nPassword: ${creds.password}`);
                toast.show("คัดลอกข้อมูลแล้ว", "success");
              } catch {
                toast.show("ไม่สามารถคัดลอกได้ กรุณาคัดลอกด้วยตนเอง", "error");
              }
            }}
          >
            <Copy size={16} /> คัดลอกข้อมูล
          </button>
        </div>
      )}
    </Modal>
  );
}

/** Reset-password button: confirm → server generates password → shown once. */
export function ResetPasswordButton({ action, userId, username }: { action: FormAction<Credentials>; userId: string; username: string }) {
  const [creds, setCreds] = useState<Credentials | null>(null);
  return (
    <>
      <ActionForm action={action} onSuccess={(d) => setCreds(d ?? null)} silentSuccess>
        <input type="hidden" name="id" value={userId} />
        <ConfirmButton
          className="btn btn-sm"
          tone="primary"
          title="รีเซ็ตรหัสผ่าน"
          message={`ต้องการสร้างรหัสผ่านใหม่สำหรับบัญชี ${username} ใช่หรือไม่? ผู้ใช้จะถูกออกจากระบบทุกอุปกรณ์`}
          confirmText="รีเซ็ตรหัสผ่าน"
        >
          <KeyRound size={14} /> รีเซ็ต
        </ConfirmButton>
      </ActionForm>
      <CredentialReveal creds={creds} onClose={() => setCreds(null)} />
    </>
  );
}

/** Create-account dialog. */
export function CreateUserDialog({ action, universities }: { action: FormAction<Credentials>; universities: { id: string; nameTh: string }[] }) {
  const [open, setOpen] = useState(false);
  const [creds, setCreds] = useState<Credentials | null>(null);
  const [role, setRole] = useState("UNIVERSITY_STAFF");
  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
        <UserPlus size={16} /> สร้างบัญชีผู้ใช้
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="สร้างบัญชีผู้ใช้ใหม่">
        <ActionForm
          action={action}
          silentSuccess
          className="stack"
          onSuccess={(d) => {
            setOpen(false);
            setCreds(d ?? null);
          }}
        >
          <SelectField
            label="บทบาท"
            name="role"
            required
            value={role}
            onChange={(e) => setRole(e.target.value)}
            options={[
              { value: "UNIVERSITY_STAFF", label: "เจ้าหน้าที่มหาวิทยาลัย" },
              { value: "UNIVERSITY_ADMIN", label: "ผู้ประสานงานมหาวิทยาลัย" },
              { value: "LIVESCORE", label: "เจ้าหน้าที่บันทึกผล (Livescore)" },
              { value: "RESULT_EDITOR", label: "ผู้จัดทำ Match Result" },
              { value: "ADMIN", label: "ผู้ดูแลระบบส่วนกลาง" },
            ]}
          />
          {role === "LIVESCORE" && <p className="small muted">หลังสร้างบัญชี กด “รายการที่รับผิดชอบ” ในตารางผู้ใช้ เพื่อกำหนดชนิดกีฬา/รายการที่บันทึกผลได้</p>}
          {!["ADMIN", "LIVESCORE", "RESULT_EDITOR"].includes(role) && (
            <SelectField label="มหาวิทยาลัย" name="universityId" required placeholder="-- เลือกมหาวิทยาลัย --" options={universities.map((u) => ({ value: u.id, label: u.nameTh }))} />
          )}
          <InputField label="ชื่อผู้ใช้ (Username)" name="username" required autoComplete="off" hint="a-z, 0-9, จุด, ขีด ความยาว 3-64 ตัว" />
          <InputField label="ชื่อที่แสดง" name="displayName" required />
          <p className="small muted">ระบบจะสร้างรหัสผ่านชั่วคราวแบบสุ่มให้อัตโนมัติ</p>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              ยกเลิก
            </button>
            <SubmitButton>สร้างบัญชี</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
      <CredentialReveal creds={creds} onClose={() => setCreds(null)} />
    </>
  );
}

/** Simple one-click toggle (status / open-close) with optional confirmation. */
export function ToggleButton({
  action, id, children, className = "btn btn-sm", confirm,
}: { action: FormAction; id: string; children: ReactNode; className?: string; confirm?: { title: string; message: string } }) {
  return (
    <ActionForm action={action}>
      <input type="hidden" name="id" value={id} />
      {confirm ? (
        <ConfirmButton className={className} title={confirm.title} message={confirm.message} tone="primary">
          {children}
        </ConfirmButton>
      ) : (
        <SubmitButton className={className} pendingText="...">
          {children}
        </SubmitButton>
      )}
    </ActionForm>
  );
}
