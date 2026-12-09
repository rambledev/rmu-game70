"use client";

import { useEffect, useState, useTransition } from "react";
import { Camera, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import Link from "next/link";
import { InputField, SelectField, FieldShell } from "@/components/forms/Field";
import { NAME_PREFIXES } from "@/lib/labels";
import { isValidThaiNationalId, normalizeNationalId } from "@/lib/thai-id";
import { checkNationalIdAction } from "@/features/athletes/actions";

export interface PersonDefaults {
  id?: string;
  prefix?: string;
  firstName?: string;
  lastName?: string;
  gender?: "MALE" | "FEMALE";
  birthDate?: string; // YYYY-MM-DD
  phone?: string | null;
  maskedNationalId?: string;
  photoUrl?: string | null;
}

interface PersonFieldsProps {
  defaults?: PersonDefaults;
  birthDateRequired?: boolean;
  onGenderChange?: (gender: "MALE" | "FEMALE" | "") => void;
  onBirthDateChange?: (value: string) => void;
  /** where an "own" duplicate links to */
  duplicateHref?: (personId: string) => string;
  /** live server-side duplicate lookup (needs a university session; off on the public form) */
  checkDuplicate?: boolean;
}

/** Shared personal-data fields for athletes and team officials. */
export function PersonFields({ defaults = {}, birthDateRequired = true, onGenderChange, onBirthDateChange, duplicateHref, checkDuplicate = true }: PersonFieldsProps) {
  const isEdit = Boolean(defaults.id);
  const [nid, setNid] = useState("");
  const [remote, setRemote] = useState<{ digits: string; status: "none" | "own" | "other" | "invalid"; personId: string | null } | null>(null);
  const [checking, startCheck] = useTransition();
  const [preview, setPreview] = useState<string | null>(defaults.photoUrl ?? null);

  // Local validity is derived during render; only the server lookup is async.
  const digits = normalizeNationalId(nid);
  const locallyValid = digits.length === 13 && isValidThaiNationalId(digits);
  const dup =
    digits.length !== 13
      ? null
      : !locallyValid
        ? { status: "invalid" as const, personId: null }
        : remote?.digits === digits
          ? remote
          : null;

  useEffect(() => {
    if (!locallyValid || !checkDuplicate) return;
    const t = setTimeout(() => {
      startCheck(async () => {
        const res = await checkNationalIdAction(digits, defaults.id);
        if (process.env.NODE_ENV === "development") {
          console.group("[DEV] checkNationalIdAction");
          console.log("Response:", res);
          console.groupEnd();
        }
        setRemote({ digits, ...res });
      });
    }, 350);
    return () => clearTimeout(t);
  }, [digits, locallyValid, defaults.id, checkDuplicate]);

  return (
    <div className="form-grid">
      <div className="span-2" style={{ display: "flex", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
        <label style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <span className="avatar avatar-lg" style={{ border: "2px dashed var(--c-border-strong)" }}>
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="รูปถ่าย" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <Camera size={32} aria-hidden="true" />
            )}
          </span>
          <span className="small" style={{ color: "var(--c-primary-500)", fontWeight: 600 }}>
            {preview ? "เปลี่ยนรูปถ่าย" : "อัปโหลดรูปถ่าย"}
          </span>
          <input
            type="file"
            name="photo"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
              setPreview(f ? URL.createObjectURL(f) : (defaults.photoUrl ?? null));
            }}
          />
        </label>
        <div style={{ flex: 1, minWidth: 240 }} className="stack">
          <FieldShell
            label="เลขประจำตัวประชาชน"
            name="nationalId"
            required={!isEdit}
            hint={isEdit ? `ปัจจุบัน ${defaults.maskedNationalId ?? ""} — เว้นว่างไว้หากไม่ต้องการเปลี่ยน` : "ตัวเลข 13 หลัก ระบบจะเข้ารหัสและแสดงเฉพาะ 4 หลักท้าย"}
          >
            {({ id, invalid, describedBy }) => (
              <div style={{ position: "relative" }}>
                <input
                  id={id}
                  name="nationalId"
                  className="input mono"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={17}
                  placeholder="x-xxxx-xxxxx-xx-x"
                  value={nid}
                  onChange={(e) => setNid(e.target.value.replace(/[^\d-\s]/g, ""))}
                  aria-invalid={invalid || dup?.status === "invalid" || dup?.status === "other"}
                  aria-describedby={describedBy}
                  required={!isEdit}
                />
                {checking && <Loader2 size={16} className="spin" style={{ position: "absolute", right: 12, top: 13, color: "var(--c-muted)" }} />}
              </div>
            )}
          </FieldShell>
          {dup?.status === "invalid" && (
            <span className="field-error row" style={{ gap: 6 }}>
              <AlertTriangle size={14} /> เลขประจำตัวประชาชนไม่ถูกต้องตามรูปแบบ
            </span>
          )}
          {dup?.status === "none" && (
            <span className="small row" style={{ gap: 6, color: "var(--c-success)" }}>
              <CheckCircle2 size={14} /> ไม่พบข้อมูลซ้ำในระบบ
            </span>
          )}
          {dup?.status === "own" && (
            <span className="small row" style={{ gap: 6, color: "var(--c-warning)" }}>
              <AlertTriangle size={14} /> พบบุคคลนี้ในมหาวิทยาลัยของท่านแล้ว
              {dup.personId && duplicateHref && (
                <Link href={duplicateHref(dup.personId)} target="_blank">
                  ดูข้อมูลเดิม
                </Link>
              )}
            </span>
          )}
          {dup?.status === "other" && (
            <span className="field-error row" style={{ gap: 6 }}>
              <AlertTriangle size={14} /> เลขนี้ถูกลงทะเบียนโดยหน่วยงานอื่นแล้ว กรุณาติดต่อผู้ดูแลระบบ
            </span>
          )}
        </div>
      </div>

      <SelectField label="คำนำหน้า" name="prefix" required options={NAME_PREFIXES.map((p) => ({ value: p, label: p }))} placeholder="-- เลือกคำนำหน้า --" defaultValue={defaults.prefix ?? ""} />
      <SelectField
        label="เพศ"
        name="gender"
        required
        options={[
          { value: "MALE", label: "ชาย" },
          { value: "FEMALE", label: "หญิง" },
        ]}
        placeholder="-- เลือกเพศ --"
        defaultValue={defaults.gender ?? ""}
        onChange={(e) => onGenderChange?.(e.target.value as "MALE" | "FEMALE" | "")}
      />
      <InputField label="ชื่อ" name="firstName" required defaultValue={defaults.firstName} maxLength={100} autoComplete="off" />
      <InputField label="นามสกุล" name="lastName" required defaultValue={defaults.lastName} maxLength={100} autoComplete="off" />
      <InputField
        label="วันเกิด"
        name="birthDate"
        type="date"
        required={birthDateRequired}
        defaultValue={defaults.birthDate}
        max={new Date().toISOString().slice(0, 10)}
        onChange={(e) => onBirthDateChange?.(e.target.value)}
        hint="ใช้คำนวณอายุตามเงื่อนไขของรายการแข่งขัน"
      />
      <InputField label="เบอร์โทรศัพท์" name="phone" type="tel" inputMode="tel" defaultValue={defaults.phone ?? ""} maxLength={12} placeholder="0812345678" />
    </div>
  );
}
