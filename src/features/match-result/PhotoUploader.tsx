"use client";

import { useEffect, useState } from "react";
import { Upload } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { PHOTO_VARIANTS } from "@/lib/competition/result-snapshot";

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX = 8 * 1024 * 1024;

/** Photo upload with a local preview before saving (type/size are re-checked on the server). */
export function PhotoUploader({ action }: { action: FormAction }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  return (
    <ActionForm action={action} className="stack" resetOnSuccess onSuccess={() => setPreview(null)}>
      <div className="form-grid">
        <label className="field">
          <span className="field-label">ประเภทภาพ</span>
          <select name="variant" className="select" defaultValue="TEAM">
            {Object.entries(PHOTO_VARIANTS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">ไฟล์ภาพ (JPG, PNG, WebP ไม่เกิน 8 MB)</span>
          <input
            type="file"
            name="photo"
            accept={ACCEPT}
            className="input"
            required
            onChange={(e) => {
              const f = e.target.files?.[0];
              setError(null);
              if (preview) URL.revokeObjectURL(preview);
              if (!f) return setPreview(null);
              if (!ACCEPT.split(",").includes(f.type)) setError("รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP");
              else if (f.size > MAX) setError("ไฟล์มีขนาดใหญ่เกิน 8 MB");
              setPreview(URL.createObjectURL(f));
            }}
          />
        </label>
      </div>
      {error && <p className="small" style={{ color: "var(--c-danger)" }}>{error}</p>}
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- local blob preview
        <img src={preview} alt="ตัวอย่างภาพก่อนอัปโหลด" style={{ maxWidth: 320, maxHeight: 240, objectFit: "contain", borderRadius: 10, border: "1px solid var(--c-border)" }} />
      )}
      <div className="form-actions">
        <SubmitButton disabled={Boolean(error)} pendingText="กำลังอัปโหลด...">
          <Upload size={16} /> อัปโหลดภาพ
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
