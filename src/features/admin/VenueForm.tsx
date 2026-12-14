"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, Save, X } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText, InputField, TextareaField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { coordsFromMapsUrl } from "@/lib/geo";

interface Props {
  action: FormAction<{ redirectTo: string }>;
  sports: { id: string; nameTh: string }[];
  defaults?: { id: string; name: string; description: string | null; mapUrl: string | null; latitude: number | null; longitude: number | null; imageKey: string | null; updatedAt: Date; sports: { id: string }[] };
}

/** Accepts "16.24, 103.25" pasted from Google Maps into the latitude box. */
function splitPastedCoords(e: React.ClipboardEvent<HTMLInputElement>) {
  const m = e.clipboardData.getData("text").match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return;
  e.preventDefault();
  const form = e.currentTarget.form!;
  (form.elements.namedItem("latitude") as HTMLInputElement).value = m[1];
  (form.elements.namedItem("longitude") as HTMLInputElement).value = m[2];
}

/** Fills empty lat/lng boxes when the pasted Google Maps link carries coordinates. */
function fillFromLink(e: React.ChangeEvent<HTMLInputElement>) {
  const c = coordsFromMapsUrl(e.target.value);
  const form = e.currentTarget.form;
  if (!c || !form) return;
  const lat = form.elements.namedItem("latitude") as HTMLInputElement;
  const lng = form.elements.namedItem("longitude") as HTMLInputElement;
  if (lat.value || lng.value) return;
  lat.value = String(c.latitude);
  lng.value = String(c.longitude);
}

export function VenueForm({ action, sports, defaults }: Props) {
  const [preview, setPreview] = useState<string | null>(defaults?.imageKey ? `/api/venues/${defaults.id}/image?v=${defaults.updatedAt.getTime()}` : null);
  const [removed, setRemoved] = useState(false);
  const chosen = new Set(defaults?.sports.map((s) => s.id));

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
        <InputField label="ชื่อสถานที่" name="name" required defaultValue={defaults?.name} placeholder="เช่น สนามอดุลปรีดีย์ดิลก" className="span-2" maxLength={200} />
        <TextareaField label="รายละเอียดสถานที่" name="description" defaultValue={defaults?.description ?? ""} placeholder="เช่น สนาม 3 มหาวิทยาลัยราชภัฏมหาสารคาม" className="span-2" rows={3} maxLength={2000} />
        <InputField
          label="ลิงก์พิกัด Google Maps"
          name="mapUrl"
          type="url"
          inputMode="url"
          className="span-2"
          defaultValue={defaults?.mapUrl ?? ""}
          placeholder="https://maps.app.goo.gl/… หรือ https://www.google.com/maps/…"
          hint="ใน Google Maps กด “แชร์” → “คัดลอกลิงก์” ถ้าลิงก์มีพิกัดอยู่ ระบบจะเติมละติจูด/ลองจิจูดให้"
          maxLength={500}
          onChange={fillFromLink}
        />
        <InputField
          label="ละติจูด (Latitude)"
          name="latitude"
          inputMode="decimal"
          defaultValue={defaults?.latitude ?? ""}
          placeholder="เช่น 16.2xxx"
          hint="หรือวางพิกัดเช่น “16.24, 103.25” ระบบจะแยกให้"
          onPaste={splitPastedCoords}
        />
        <InputField label="ลองจิจูด (Longitude)" name="longitude" inputMode="decimal" defaultValue={defaults?.longitude ?? ""} placeholder="เช่น 103.2xxx" />
        {(defaults?.mapUrl || (defaults?.latitude != null && defaults.longitude != null)) && (
          <div className="span-2">
            <a href={defaults.mapUrl ?? `https://www.google.com/maps?q=${defaults.latitude},${defaults.longitude}`} target="_blank" rel="noreferrer" className="btn btn-sm">
              <MapPin size={14} /> เปิดใน Google Maps
            </a>
          </div>
        )}

        <fieldset className="span-2 field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field-label">ชนิดกีฬาที่ใช้สนามนี้</legend>
          <div className="chip-list">
            {sports.map((s) => (
              <label key={s.id} className="checkbox" style={{ minWidth: 160 }}>
                <input type="checkbox" name="sportIds" value={s.id} defaultChecked={chosen.has(s.id)} />
                <span>{s.nameTh}</span>
              </label>
            ))}
          </div>
          <FieldErrorText name="sportIds" />
        </fieldset>

        <div className="span-2 field">
          <label className="field-label" htmlFor="venue-image">รูปประจำสถานที่</label>
          {preview && !removed && (
            // eslint-disable-next-line @next/next/no-img-element -- private upload / blob preview, not optimisable
            <img src={preview} alt="รูปสถานที่" style={{ maxWidth: 360, maxHeight: 220, objectFit: "cover", borderRadius: 10, border: "1px solid var(--c-border)" }} />
          )}
          <input id="venue-image" type="file" name="image" accept="image/jpeg,image/png,image/webp" onChange={onFile} className="input" />
          <span className="field-hint">JPG, PNG หรือ WEBP ไม่เกิน 5 MB</span>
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
        <Link href="/backend/admin/venues" className="btn">
          <X size={16} /> ยกเลิก
        </Link>
        <SubmitButton>
          <Save size={16} /> บันทึก
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
