"use client";

import { useState } from "react";
import Link from "next/link";
import { Save, X } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText, InputField, SelectField, TextareaField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";

interface Props {
  action: FormAction<{ redirectTo: string }>;
  defaults?: {
    id: string; category: string; titleTh: string; titleEn: string | null; leadTh: string; leadEn: string | null; bodyTh: string; bodyEn: string | null;
    imageKey: string | null; publishedAt: Date; isMock: boolean; updatedAt: Date;
  };
}

const CATEGORIES = [
  { value: "PRESS", label: "ข่าวประชาสัมพันธ์" },
  { value: "HIGHLIGHT", label: "ไฮไลท์การแข่งขัน" },
  { value: "ANNOUNCEMENT", label: "ประกาศคณะกรรมการ" },
];

/** yyyy-mm-dd in Thai time, for <input type="date">. */
const bkkDay = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

export function NewsForm({ action, defaults }: Props) {
  const [preview, setPreview] = useState<string | null>(defaults?.imageKey ? `/api/news/${defaults.id}/image?v=${defaults.updatedAt.getTime()}` : null);
  const [removed, setRemoved] = useState(false);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) {
      setPreview(URL.createObjectURL(f));
      setRemoved(false);
    }
  }

  return (
    <ActionForm action={action} className="card">
      <div className="card-body form-grid">
        {defaults?.isMock && <div className="alert alert-warning small span-2">ข่าวนี้เป็นข่าวตัวอย่าง (mock) เมื่อบันทึกการแก้ไข ข่าวจะกลายเป็นข่าวจริงและแสดงบนหน้าแรกเสมอ</div>}
        <SelectField label="ประเภทข่าว" name="category" required options={CATEGORIES} defaultValue={defaults?.category ?? "PRESS"} />
        <InputField label="วันที่เผยแพร่" name="publishedAt" type="date" required defaultValue={bkkDay(defaults?.publishedAt ?? new Date())} />
        <InputField label="หัวข้อข่าว (ภาษาไทย)" name="titleTh" required defaultValue={defaults?.titleTh} className="span-2" maxLength={300} />
        <TextareaField label="เนื้อหาย่อ (ภาษาไทย)" name="leadTh" required defaultValue={defaults?.leadTh} className="span-2" rows={3} maxLength={1000} hint="แสดงบนการ์ดข่าวที่หน้าแรก" />
        <TextareaField label="เนื้อหาข่าว (ภาษาไทย)" name="bodyTh" required defaultValue={defaults?.bodyTh} className="span-2" rows={8} maxLength={20000} hint="เว้นบรรทัดว่าง 1 บรรทัดเพื่อขึ้นย่อหน้าใหม่" />

        <details className="span-2" open={Boolean(defaults?.titleEn)}>
          <summary className="field-label" style={{ cursor: "pointer" }}>ภาษาอังกฤษ (ไม่บังคับ — ถ้าเว้นว่าง หน้าแรกโหมด EN จะแสดงภาษาไทย)</summary>
          <div className="form-grid" style={{ marginTop: 12 }}>
            <InputField label="Title (English)" name="titleEn" defaultValue={defaults?.titleEn ?? ""} className="span-2" maxLength={300} />
            <TextareaField label="Summary (English)" name="leadEn" defaultValue={defaults?.leadEn ?? ""} className="span-2" rows={3} maxLength={1000} />
            <TextareaField label="Body (English)" name="bodyEn" defaultValue={defaults?.bodyEn ?? ""} className="span-2" rows={8} maxLength={20000} hint="Separate paragraphs with a blank line" />
          </div>
        </details>

        <div className="span-2 field">
          <label className="field-label" htmlFor="news-image">รูปประกอบข่าว</label>
          {preview && !removed && (
            // eslint-disable-next-line @next/next/no-img-element -- private upload / blob preview, not optimisable
            <img src={preview} alt="รูปประกอบข่าว" style={{ maxWidth: 360, maxHeight: 220, objectFit: "cover", borderRadius: 10, border: "1px solid var(--c-border)" }} />
          )}
          <input id="news-image" type="file" name="image" accept="image/jpeg,image/png,image/webp" onChange={onFile} className="input" />
          <span className="field-hint">JPG, PNG หรือ WEBP ไม่เกิน 5 MB · ถ้าไม่ใส่รูป ระบบจะใช้รูปสนามแข่งขันแทน</span>
          {defaults?.imageKey && (
            <label className="checkbox">
              <input type="checkbox" name="removeImage" checked={removed} onChange={(e) => setRemoved(e.target.checked)} />
              <span>ลบรูปเดิม</span>
            </label>
          )}
          <FieldErrorText name="image" />
        </div>
      </div>
      <div className="card-footer form-actions">
        <Link href="/backend/admin/news" className="btn">
          <X size={16} /> ยกเลิก
        </Link>
        <SubmitButton>
          <Save size={16} /> บันทึก
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
