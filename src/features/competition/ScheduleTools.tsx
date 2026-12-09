"use client";

import { useState } from "react";
import { CalendarClock, Settings2 } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { InputField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { Modal } from "@/components/ui/Modal";
import { toBangkokInputValue } from "@/lib/labels";
import { matchDuration, type MatchRules } from "@/lib/competition/match-rules";
import type { ScoringTypeKey } from "@/lib/competition/scoring";
import { VENUE_LIST_ID } from "@/features/competition/VenueDatalist";

function endTime(start: string, minutes: number) {
  if (!start) return null;
  const d = new Date(`${start}:00+07:00`);
  if (Number.isNaN(d.getTime())) return null;
  return toBangkokInputValue(new Date(d.getTime() + minutes * 60_000)).slice(11);
}

/** Per-fixture date/time + venue, showing the expected end from the sport's match length. */
export function MatchTimeButton({ action, matchLabel, scheduledAt, venue, durationMinutes }: { action: FormAction; matchLabel: string; scheduledAt: Date | null; venue: string | null; durationMinutes: number }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(toBangkokInputValue(scheduledAt));
  const end = endTime(start, durationMinutes);
  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
        <CalendarClock size={13} /> กำหนดเวลา
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`กำหนดเวลา — ${matchLabel}`}>
        <ActionForm action={action} className="stack" onSuccess={() => setOpen(false)}>
          <InputField label="วันเวลาแข่งขัน (เวลาไทย)" name="scheduledAt" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
          <p className="small muted">ตามกติกาใช้เวลาแข่งประมาณ {durationMinutes} นาที{end ? ` — สิ้นสุดประมาณ ${end} น.` : ""}</p>
          <InputField label="สนามแข่งขัน" name="venue" list={VENUE_LIST_ID} autoComplete="off" hint="เลือกจากสนามที่บันทึกไว้ หรือพิมพ์ชื่อเอง" defaultValue={venue ?? ""} maxLength={200} />
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setOpen(false)}>ยกเลิก</button>
            <SubmitButton>บันทึกเวลา</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}

/** Event rules (periods/minutes or sets/points) + auto-schedule all fixtures from the match length. */
export function EventRulesButton({ scoringType, rules, custom, rulesAction, autoAction }: { scoringType: ScoringTypeKey; rules: MatchRules; custom: boolean; rulesAction: FormAction; autoAction: FormAction }) {
  const [open, setOpen] = useState(false);
  const [r, setR] = useState(rules);
  const num = (key: keyof MatchRules, label: string, hint?: string) => (
    <InputField key={key} label={label} name={key} type="number" min={0} value={r[key]} hint={hint} onChange={(e) => setR({ ...r, [key]: Number(e.target.value) })} />
  );
  const timed = scoringType === "GOALS" || scoringType === "POINTS";
  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
        <Settings2 size={13} /> กติกา / เวลา
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="กติกาและเวลาการแข่งขัน" width={640}>
        <div className="stack" style={{ gap: 20 }}>
          <ActionForm action={rulesAction} className="stack">
            <strong>กติกาการนับคะแนน / เวลา {custom ? "" : <span className="small muted">(ค่าเริ่มต้นของชนิดกีฬา)</span>}</strong>
            <div className="form-grid">
              {timed && [num("periods", "จำนวนช่วง/ครึ่ง", "0 = ไม่จับเวลา"), num("periodMinutes", "นาทีต่อช่วง"), num("breakMinutes", "พักระหว่างช่วง (นาที)")]}
              {scoringType === "SETS" && [num("setsToWin", "จำนวนเซต/เกมที่ต้องชนะ"), num("pointsPerSet", "แต้มต่อเซต", "0 = ไม่กำหนด"), num("decidingSetPoints", "แต้มเซตตัดสิน"), num("minutesPerSet", "เวลาโดยประมาณต่อเซต (นาที)")]}
              {num("matchMinutes", "เวลาต่อคู่ (กรณีไม่จับเวลา/จัดอันดับ)")}
            </div>
            {/* the other rule fields are kept as they are */}
            {(Object.keys(r) as (keyof MatchRules)[])
              .filter((k) => !(timed ? ["periods", "periodMinutes", "breakMinutes"] : scoringType === "SETS" ? ["setsToWin", "pointsPerSet", "decidingSetPoints", "minutesPerSet"] : []).includes(k) && k !== "matchMinutes")
              .map((k) => <input key={k} type="hidden" name={k} value={r[k]} />)}
            <p className="small muted">ใช้เวลาแข่งต่อคู่ประมาณ <strong>{matchDuration(scoringType, r)}</strong> นาที — ใช้คำนวณเวลาสิ้นสุด จัดเวลาอัตโนมัติ และนาฬิกาในหน้าบันทึกคะแนน</p>
            <div className="form-actions">
              {custom && <SubmitButton className="btn" name="reset" value="1">ใช้ค่าเริ่มต้น</SubmitButton>}
              <SubmitButton>บันทึกกติกา</SubmitButton>
            </div>
          </ActionForm>
          <hr style={{ border: 0, borderTop: "1px solid var(--c-border)", margin: 0 }} />
          <ActionForm action={autoAction} className="stack">
            <strong>จัดเวลาทุกคู่อัตโนมัติ</strong>
            <div className="form-grid">
              <InputField label="เริ่มคู่แรก (เวลาไทย)" name="start" type="datetime-local" required />
              <InputField label="จำนวนสนามที่ใช้พร้อมกัน" name="courts" type="number" min={1} max={20} defaultValue={1} required />
              <InputField label="เผื่อเวลาระหว่างคู่ (นาที)" name="bufferMinutes" type="number" min={0} max={240} defaultValue={15} required />
              <InputField label="ชื่อสนาม (ถ้ามีหลายสนามจะต่อท้ายหมายเลข)" name="venue" list={VENUE_LIST_ID} autoComplete="off" hint="เลือกจากสนามที่บันทึกไว้ หรือพิมพ์ชื่อเอง" maxLength={200} />
            </div>
            <label className="checkbox">
              <input type="checkbox" name="onlyEmpty" defaultChecked /> <span>เฉพาะคู่ที่ยังไม่กำหนดเวลา</span>
            </label>
            <p className="small muted">เรียงตามรอบและหมายเลขคู่ คู่ละ {matchDuration(scoringType, rules)} นาทีตามกติกาที่บันทึกไว้ + เวลาเผื่อ (คู่ที่เริ่มแข่งแล้วจะไม่ถูกเปลี่ยน)</p>
            <div className="form-actions">
              <SubmitButton>จัดเวลาอัตโนมัติ</SubmitButton>
            </div>
          </ActionForm>
        </div>
      </Modal>
    </>
  );
}
