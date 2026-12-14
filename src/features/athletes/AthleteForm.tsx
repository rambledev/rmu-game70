"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Lock, Save, Trophy, UserRound, X } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { PersonFields, type PersonDefaults } from "@/features/athletes/PersonFields";
import { calculateAge, REVIEW_STATUS_LABEL, type ReviewStatusKey } from "@/lib/labels";

export interface EntryOption {
  entryId: string;
  sportId: string;
  sportName: string;
  eventName: string;
  gender: "MALE" | "FEMALE" | "MIXED" | "OPEN";
  genderLabel: string;
  minAge: number | null;
  maxAge: number | null;
  count: number;
  max: number;
  status: ReviewStatusKey;
  available: boolean;
}

interface AthleteFormProps {
  action: FormAction<{ redirectTo: string }>;
  options: EntryOption[];
  defaults?: PersonDefaults;
  /** entryId → registration status for existing registrations (edit mode) */
  current?: Record<string, ReviewStatusKey>;
  cancelHref: string;
}

const EDITABLE: ReviewStatusKey[] = ["DRAFT", "SUBMITTED", "REVISION_REQUIRED"];

export function AthleteForm({ action, options, defaults, current = {}, cancelHref }: AthleteFormProps) {
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "">(defaults?.gender ?? "");
  const [birthDate, setBirthDate] = useState(defaults?.birthDate ?? "");
  const [selected, setSelected] = useState<Set<string>>(new Set(Object.keys(current)));
  const age = calculateAge(birthDate || null);

  const grouped = useMemo(() => {
    const map = new Map<string, { sportName: string; items: EntryOption[] }>();
    for (const o of options) {
      const g = map.get(o.sportId) ?? { sportName: o.sportName, items: [] };
      g.items.push(o);
      map.set(o.sportId, g);
    }
    return [...map.values()];
  }, [options]);

  const reasonDisabled = (o: EntryOption): string | null => {
    const existing = current[o.entryId];
    if (existing && !EDITABLE.includes(existing)) return `สถานะ: ${REVIEW_STATUS_LABEL[existing]}`;
    if (existing) return null;
    if (!o.available) return "รายการถูกล็อก";
    if (o.count >= o.max) return "เต็มแล้ว";
    if (gender && o.gender === "MALE" && gender !== "MALE") return "เฉพาะชาย";
    if (gender && o.gender === "FEMALE" && gender !== "FEMALE") return "เฉพาะหญิง";
    if (age !== null && o.minAge !== null && age < o.minAge) return `อายุ ${o.minAge}+`;
    if (age !== null && o.maxAge !== null && age > o.maxAge) return `อายุไม่เกิน ${o.maxAge}`;
    return null;
  };

  return (
    <ActionForm action={action} id="athlete-form" className="stack">
      <section className="card">
        <div className="card-header">
          <h2>
            <UserRound size={20} /> ข้อมูลส่วนบุคคล
          </h2>
        </div>
        <div className="card-body">
          <PersonFields defaults={defaults} onGenderChange={setGender} onBirthDateChange={setBirthDate} duplicateHref={(id) => `/backend/athletes/${id}`} />
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2>
            <Trophy size={20} /> รายการแข่งขันที่สมัคร
          </h2>
          <span className="small muted">เลือกได้มากกว่า 1 รายการ ตามเงื่อนไขของแต่ละชนิดกีฬา</span>
        </div>
        <div className="card-body stack">
          <FieldErrorText name="entryIds" />
          {grouped.length === 0 ? (
            <div className="alert alert-warning">
              ยังไม่มีรายการแข่งขันที่ส่งไว้ กรุณา <Link href="/backend/sports">เลือกรายการแข่งขัน</Link> ก่อนเพิ่มนักกีฬา
            </div>
          ) : (
            grouped.map((g) => (
              <fieldset key={g.sportName} style={{ border: "1px solid var(--c-border)", borderRadius: 12, padding: "10px 16px 14px", margin: 0 }}>
                <legend style={{ padding: "0 6px", fontWeight: 700, color: "var(--c-primary-800)" }}>{g.sportName}</legend>
                <div className="grid grid-2" style={{ gap: 8 }}>
                  {g.items.map((o) => {
                    const reason = reasonDisabled(o);
                    const locked = Boolean(current[o.entryId]) && Boolean(reason);
                    const checked = selected.has(o.entryId);
                    return (
                      <label key={o.entryId} className="checkbox" style={{ padding: "8px 10px", borderRadius: 10, background: checked ? "var(--c-cyan-100)" : "var(--c-surface-2)", opacity: reason && !checked ? 0.6 : 1, justifyContent: "space-between" }}>
                        <span className="row" style={{ gap: 8 }}>
                          <input
                            type="checkbox"
                            name="entryIds"
                            value={o.entryId}
                            checked={checked}
                            disabled={Boolean(reason)}
                            onChange={() =>
                              setSelected((s) => {
                                const n = new Set(s);
                                if (n.has(o.entryId)) n.delete(o.entryId);
                                else n.add(o.entryId);
                                return n;
                              })
                            }
                          />
                          <span>
                            {o.eventName} <span className="cell-sub">({o.genderLabel})</span>
                          </span>
                        </span>
                        <span className="small muted row" style={{ gap: 4 }}>
                          {locked && <Lock size={12} />}
                          {reason ?? `${o.count}/${o.max}`}
                        </span>
                        {locked && checked && <input type="hidden" name="entryIds" value={o.entryId} />}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))
          )}
        </div>
      </section>

      <div className="form-actions">
        <Link href={cancelHref} className="btn">
          <X size={16} /> ยกเลิก
        </Link>
        <SubmitButton>
          <Save size={16} /> บันทึกข้อมูลนักกีฬา
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
