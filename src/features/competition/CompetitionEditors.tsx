"use client";

import { useState, type ReactNode } from "react";
import { Wand2 } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { FieldErrorText, InputField, SelectField, TextareaField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Modal } from "@/components/ui/Modal";
import { COMPETITION_FORMAT_HINT, COMPETITION_FORMAT_LABEL, STAGE_KIND_LABEL, type CompetitionFormatKey, type StageKindKey } from "@/lib/labels";
import { VENUE_LIST_ID } from "@/features/competition/VenueDatalist";

export interface TeamOption {
  id: string;
  label: string;
}

// ─────────────── Generate schedule ───────────────

interface GenerateProps {
  action: FormAction;
  allowed: CompetitionFormatKey[];
  teamCount: number;
  hasCompetition: boolean;
}

/** Suggested group split: groups of ~4 teams, top 2 advance. */
function suggestGroups(n: number) {
  const groups = Math.max(2, Math.min(Math.floor(n / 2), Math.round(n / 4)));
  return { groups, advance: Math.min(2, Math.floor(n / groups) - 1) || 1 };
}

export function GenerateForm({ action, allowed, teamCount, hasCompetition }: GenerateProps) {
  const [format, setFormat] = useState<CompetitionFormatKey>(allowed[0]);
  const s = suggestGroups(teamCount);

  return (
    <ActionForm action={action} className="stack">
      <div className="grid grid-2" role="radiogroup" aria-label="รูปแบบการแข่งขัน" style={{ gap: 10 }}>
        {allowed.map((f) => (
          <label
            key={f}
            className="checkbox"
            style={{
              alignItems: "flex-start",
              padding: "12px 14px",
              borderRadius: 12,
              border: `2px solid ${format === f ? "var(--c-primary-500)" : "var(--c-border)"}`,
              background: format === f ? "var(--c-primary-50)" : "var(--c-surface)",
            }}
          >
            <input type="radio" name="format" value={f} checked={format === f} onChange={() => setFormat(f)} style={{ marginTop: 4 }} />
            <span>
              <strong style={{ color: "var(--c-primary-800)" }}>{COMPETITION_FORMAT_LABEL[f]}</strong>
              <span className="cell-sub" style={{ display: "block" }}>
                {COMPETITION_FORMAT_HINT[f]}
              </span>
            </span>
          </label>
        ))}
      </div>
      <FieldErrorText name="format" />

      {format === "GROUP_KNOCKOUT" && (
        <div className="form-grid">
          <InputField label="จำนวนสาย" name="groupCount" type="number" min={2} max={Math.max(2, Math.floor(teamCount / 2))} defaultValue={s.groups} required hint={`มี ${teamCount} ทีม`} />
          <InputField label="จำนวนทีมที่เข้ารอบต่อสาย" name="advancePerGroup" type="number" min={1} max={8} defaultValue={s.advance} required />
        </div>
      )}

      {format !== "MANUAL" && (
        <p className="small muted">
          ระบบจะสร้างตารางด้วยรหัสตำแหน่ง (เช่น A1 vs A2) ก่อน แล้วจึง <strong>จับสลาก</strong> ด้วยวงล้อเพื่อกำหนดว่าทีมใดอยู่ตำแหน่งใด
        </p>
      )}

      <div className="form-actions">
        {hasCompetition ? (
          <ConfirmButton className="btn btn-primary" tone="primary" title="สร้างตารางใหม่" message="ตารางเดิมทั้งหมด (รอบ คู่แข่งขัน วันเวลา สนาม) จะถูกแทนที่ ต้องการดำเนินการต่อใช่หรือไม่?" confirmText="สร้างใหม่">
            <Wand2 size={16} /> สร้างตารางใหม่
          </ConfirmButton>
        ) : (
          <SubmitButton pendingText="กำลังจัดตาราง...">
            <Wand2 size={16} /> {format === "MANUAL" ? "เริ่มจัดเอง" : "สร้างตารางการแข่งขัน"}
          </SubmitButton>
        )}
      </div>
    </ActionForm>
  );
}

// ─────────────── Stage (round / group) form ───────────────

interface StageValues {
  name: string;
  kind: StageKindKey;
  scheduledAt: string;
  venue: string;
}

export function StageFormButton({ action, stage, children, className = "btn btn-sm" }: { action: FormAction; stage?: StageValues; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={stage ? "แก้ไขรอบ / สาย" : "เพิ่มรอบ / สาย"} width={560}>
        <ActionForm action={action} className="stack" onSuccess={() => setOpen(false)}>
          <div className="form-grid">
            <InputField label="ชื่อรอบ / สาย" name="name" required defaultValue={stage?.name} placeholder="เช่น สาย A, รอบรองชนะเลิศ" maxLength={100} />
            <SelectField label="ประเภท" name="kind" required defaultValue={stage?.kind ?? "GROUP"} options={Object.entries(STAGE_KIND_LABEL).map(([value, label]) => ({ value, label }))} />
            <InputField label="วันเวลา (ถ้ามี)" name="scheduledAt" type="datetime-local" defaultValue={stage?.scheduledAt} hint="ใช้กับรอบจัดอันดับ/ประกวดที่แข่งพร้อมกัน" />
            <InputField label="สนาม / สถานที่" name="venue" list={VENUE_LIST_ID} autoComplete="off" hint="เลือกจากสนามที่บันทึกไว้ หรือพิมพ์ชื่อเอง" defaultValue={stage?.venue} maxLength={200} />
          </div>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              ยกเลิก
            </button>
            <SubmitButton>บันทึก</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}

// ─────────────── Match form ───────────────

export interface MatchValues {
  round: number;
  homeEntryId: string;
  awayEntryId: string;
  homeLabel: string;
  awayLabel: string;
  scheduledAt: string;
  venue: string;
  note: string;
}

function SideFields({ side, teams, entryId, label }: { side: "home" | "away"; teams: TeamOption[]; entryId: string; label: string }) {
  const [value, setValue] = useState(entryId);
  const title = side === "home" ? "ทีมที่ 1 (เหย้า)" : "ทีมที่ 2 (เยือน)";
  return (
    <div className="stack" style={{ gap: 8 }}>
      <SelectField
        label={title}
        name={`${side}EntryId`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="— ยังไม่ทราบทีม —"
        options={teams.map((t) => ({ value: t.id, label: t.label }))}
      />
      {!value && <InputField label="ข้อความแสดงแทน" name={`${side}Label`} defaultValue={label} placeholder="เช่น ที่ 1 สาย A, ผู้ชนะคู่ที่ 3" maxLength={100} />}
    </div>
  );
}

export function MatchFormButton({
  action,
  teams,
  match,
  defaultRound = 1,
  children,
  className = "btn btn-sm",
  title,
}: {
  action: FormAction;
  teams: TeamOption[];
  match?: MatchValues;
  defaultRound?: number;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label={title} title={title}>
        {children}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={match ? "แก้ไขคู่การแข่งขัน" : "เพิ่มคู่การแข่งขัน"} width={640}>
        <ActionForm action={action} className="stack" onSuccess={() => setOpen(false)}>
          <div className="form-grid">
            <SideFields side="home" teams={teams} entryId={match?.homeEntryId ?? ""} label={match?.homeLabel ?? ""} />
            <SideFields side="away" teams={teams} entryId={match?.awayEntryId ?? ""} label={match?.awayLabel ?? ""} />
            <InputField label="รอบที่ / นัดที่" name="round" type="number" min={1} max={50} required defaultValue={match?.round ?? defaultRound} />
            <InputField label="วันเวลาแข่งขัน" name="scheduledAt" type="datetime-local" defaultValue={match?.scheduledAt} />
            <InputField label="สนาม / สถานที่" name="venue" list={VENUE_LIST_ID} autoComplete="off" hint="เลือกจากสนามที่บันทึกไว้ หรือพิมพ์ชื่อเอง" className="span-2" defaultValue={match?.venue} maxLength={200} />
            <TextareaField label="หมายเหตุ" name="note" className="span-2" defaultValue={match?.note} maxLength={500} rows={2} />
          </div>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              ยกเลิก
            </button>
            <SubmitButton>{match ? "บันทึก" : "เพิ่มคู่"}</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}

