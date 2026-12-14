"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, FileText, Send, ShieldCheck, Trophy, UserCog, UserRound } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText, FieldShell, InputField, SelectField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { PersonFields } from "@/features/athletes/PersonFields";
import { calculateAge, POSITION_LABEL, POSITIONS } from "@/lib/labels";

export interface PublicOption {
  entryId: string;
  sportName: string;
  eventName: string;
  gender: "MALE" | "FEMALE" | "MIXED" | "OPEN";
  genderLabel: string;
  minAge: number | null;
  maxAge: number | null;
}

interface Props {
  action: FormAction<{ universityName: string }>;
  universityName: string;
  options: PublicOption[];
  officialSports: { id: string; nameTh: string }[];
}

type ApplyAs = "athlete" | "official";

export function SelfRegisterForm({ action, universityName, options, officialSports }: Props) {
  const [applyAs, setApplyAs] = useState<ApplyAs>("athlete");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "">("");
  const [birthDate, setBirthDate] = useState("");
  const [done, setDone] = useState(false);
  const age = calculateAge(birthDate || null);

  const grouped = useMemo(() => {
    const map = new Map<string, PublicOption[]>();
    for (const o of options) map.set(o.sportName, [...(map.get(o.sportName) ?? []), o]);
    return [...map.entries()];
  }, [options]);

  const reason = (o: PublicOption): string | null => {
    if (gender && o.gender === "MALE" && gender !== "MALE") return "เฉพาะชาย";
    if (gender && o.gender === "FEMALE" && gender !== "FEMALE") return "เฉพาะหญิง";
    if (age !== null && o.minAge !== null && age < o.minAge) return `อายุ ${o.minAge} ปีขึ้นไป`;
    if (age !== null && o.maxAge !== null && age > o.maxAge) return `อายุไม่เกิน ${o.maxAge} ปี`;
    return null;
  };

  if (done) {
    return (
      <section className="card card-pad stack" style={{ alignItems: "center", textAlign: "center", padding: 40 }}>
        <CheckCircle2 size={56} color="var(--c-success)" aria-hidden="true" />
        <h2>ส่งใบสมัครเรียบร้อยแล้ว</h2>
        <p className="muted">ตัวแทน{universityName}จะตรวจสอบและคัดเลือกเข้าทีมเพื่อส่งเข้าแข่งขัน หากมีข้อสงสัยกรุณาติดต่อตัวแทนมหาวิทยาลัยของท่าน</p>
        <button type="button" className="btn" onClick={() => setDone(false)}>
          สมัครให้บุคคลอื่น
        </button>
      </section>
    );
  }

  return (
    <ActionForm action={action} className="stack" id="self-register-form" onSuccess={() => setDone(true)}>
      <section className="card">
        <div className="card-header">
          <h2>สมัครในฐานะ</h2>
        </div>
        <div className="card-body">
          <div className="grid grid-2" role="radiogroup" aria-label="สมัครในฐานะ" style={{ gap: 10 }}>
            {(
              [
                { value: "athlete", label: "นักกีฬา", hint: "เลือกรายการแข่งขันที่ต้องการลงแข่ง", icon: <Trophy size={20} /> },
                { value: "official", label: "ผู้จัดการทีม / ผู้ควบคุมทีม / ผู้ฝึกสอน", hint: "เลือกชนิดกีฬาและตำแหน่งที่ดูแล", icon: <UserCog size={20} /> },
              ] as const
            ).map((o) => (
              <label
                key={o.value}
                className="checkbox"
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  alignItems: "flex-start",
                  border: `2px solid ${applyAs === o.value ? "var(--c-primary-500)" : "var(--c-border)"}`,
                  background: applyAs === o.value ? "var(--c-primary-50)" : "var(--c-surface)",
                }}
              >
                <input type="radio" name="applyAs" value={o.value} checked={applyAs === o.value} onChange={() => setApplyAs(o.value)} style={{ marginTop: 4 }} />
                <span className="stack" style={{ gap: 2 }}>
                  <span className="row" style={{ gap: 6, fontWeight: 700, color: "var(--c-primary-800)" }}>
                    {o.icon} {o.label}
                  </span>
                  <span className="small muted">{o.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2>
            <UserRound size={20} /> ข้อมูลส่วนบุคคล
          </h2>
        </div>
        <div className="card-body">
          <PersonFields onGenderChange={setGender} onBirthDateChange={setBirthDate} checkDuplicate={false} birthDateRequired={applyAs === "athlete"} />
          <div className="form-grid" style={{ marginTop: 16 }}>
            <InputField label="อีเมล Google (สำหรับเข้าสู่ระบบ)" name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} placeholder="name@gmail.com" hint="ใช้เข้าสู่ระบบด้วย Google เพื่อดูข้อมูลและผลการแข่งขันของท่าน (ไม่บังคับ)" />
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2>
            <FileText size={20} /> เอกสารหลักฐานการเป็นบุคลากร
          </h2>
        </div>
        <div className="card-body">
          <FieldShell label="ไฟล์หลักฐานการเป็นบุคลากร (PDF หรือรูปภาพ)" name="proof" required hint="เช่น หนังสือรับรองการเป็นบุคลากร / สำเนาบัตรเจ้าหน้าที่ ไฟล์ PDF, JPG, PNG หรือ WEBP ไม่เกิน 5 MB">
            {({ id, invalid, describedBy }) => (
              <input id={id} type="file" name="proof" accept="application/pdf,image/jpeg,image/png,image/webp" required className="input" aria-invalid={invalid} aria-describedby={describedBy} style={{ paddingTop: 8 }} />
            )}
          </FieldShell>
        </div>
      </section>

      {applyAs === "athlete" ? (
        <>
      <section className="card">
        <div className="card-header">
          <h2>
            <Trophy size={20} /> ชนิดกีฬาและรายการที่ต้องการสมัคร
          </h2>
          <span className="small muted">เลือกได้มากกว่า 1 รายการ ตามเงื่อนไขของแต่ละชนิดกีฬา</span>
        </div>
        <div className="card-body stack">
          <FieldErrorText name="entryIds" />
          {grouped.length === 0 && <p className="muted">ขณะนี้ไม่มีรายการแข่งขันที่เปิดรับนักกีฬาเพิ่ม</p>}
          {grouped.map(([sport, items]) => (
            <fieldset key={sport} style={{ border: "1px solid var(--c-border)", borderRadius: 12, padding: "10px 16px 14px", margin: 0 }}>
              <legend style={{ padding: "0 6px", fontWeight: 700, color: "var(--c-primary-800)" }}>{sport}</legend>
              <div className="grid grid-2" style={{ gap: 8 }}>
                {items.map((o) => {
                  const r = reason(o);
                  return (
                    <label key={o.entryId} className="checkbox" style={{ padding: "8px 10px", borderRadius: 10, background: "var(--c-surface-2)", opacity: r ? 0.55 : 1, justifyContent: "space-between" }}>
                      <span className="row" style={{ gap: 8 }}>
                        <input type="checkbox" name="entryIds" value={o.entryId} disabled={Boolean(r)} />
                        <span>
                          {o.eventName} <span className="cell-sub">({o.genderLabel})</span>
                        </span>
                      </span>
                      {r && <span className="small muted">{r}</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </section>
        </>
      ) : (
      <section className="card">
        <div className="card-header">
          <h2>
            <UserCog size={20} /> ชนิดกีฬาและตำแหน่งที่ต้องการสมัคร
          </h2>
        </div>
        <div className="card-body form-grid">
          <SelectField
            label="ชนิดกีฬา"
            name="sportId"
            required
            placeholder="— เลือกชนิดกีฬา —"
            options={officialSports.map((sp) => ({ value: sp.id, label: sp.nameTh }))}
            hint={officialSports.length === 0 ? "มหาวิทยาลัยยังไม่ได้ส่งรายการแข่งขัน" : undefined}
          />
          <SelectField label="ตำแหน่ง" name="position" required placeholder="— เลือกตำแหน่ง —" options={POSITIONS.map((p) => ({ value: p, label: POSITION_LABEL[p] }))} />
        </div>
      </section>
      )}

      <section className="card">
        <div className="card-header">
          <h2>
            <ShieldCheck size={20} /> การขอความยินยอมเก็บรวบรวมข้อมูลส่วนบุคคล
          </h2>
        </div>
        <div className="card-body stack">
          <div className="small" style={{ background: "var(--c-surface-2)", border: "1px solid var(--c-border)", borderRadius: 10, padding: "14px 16px", maxHeight: 260, overflowY: "auto", lineHeight: 1.8 }}>
            <p>
              ข้าพเจ้ายินยอมให้ <strong>{universityName}</strong> และคณะกรรมการจัดการแข่งขัน <strong>“ตักสิลาเกมส์ 2570” (TAKASILA GAMES 2027)</strong> โดยมหาวิทยาลัยราชภัฏมหาสารคามในฐานะเจ้าภาพ
              เก็บรวบรวม ใช้ และเปิดเผยข้อมูลส่วนบุคคลของข้าพเจ้า ได้แก่ ชื่อ-นามสกุล เลขประจำตัวประชาชน เพศ วันเดือนปีเกิด เบอร์โทรศัพท์ รูปถ่าย และเอกสารหลักฐานการเป็นบุคลากร
            </p>
            <p style={{ marginTop: 8 }}>
              <strong>วัตถุประสงค์:</strong> เพื่อใช้ในการลงทะเบียนเป็นนักกีฬา ผู้จัดการทีม ผู้ควบคุมทีม หรือผู้ฝึกสอน ตรวจสอบคุณสมบัติ จัดทำบัตรประจำตัว และการบริหารจัดการการแข่งขันตักสิลาเกมส์ 2570 เท่านั้น
            </p>
            <p style={{ marginTop: 8 }}>
              ข้อมูลจะถูกเก็บรักษาอย่างปลอดภัย เลขประจำตัวประชาชนถูกเข้ารหัส และเปิดให้เข้าถึงได้เฉพาะผู้ที่เกี่ยวข้องกับการลงทะเบียน เก็บไว้เท่าที่จำเป็นต่อการจัดการแข่งขัน
              ข้าพเจ้ามีสิทธิขอเข้าถึง แก้ไข หรือถอนความยินยอมได้ โดยติดต่อตัวแทนมหาวิทยาลัยของข้าพเจ้า ทั้งนี้ การถอนความยินยอมอาจทำให้ไม่สามารถเข้าร่วมการแข่งขันได้
            </p>
          </div>
          <label className="checkbox" style={{ alignItems: "flex-start" }}>
            <input type="checkbox" name="consent" value="on" required style={{ marginTop: 4 }} />
            <span style={{ fontWeight: 600 }}>ข้าพเจ้าได้อ่านและยินยอมให้เก็บรวบรวม ใช้ และเปิดเผยข้อมูลส่วนบุคคลตามรายละเอียดข้างต้น</span>
          </label>
          <FieldErrorText name="consent" />
        </div>
      </section>

      <div className="form-actions">
        <SubmitButton pendingText="กำลังส่งใบสมัคร...">
          <Send size={16} /> ส่งใบสมัคร
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
