"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ClipboardList, Lock, Save, Undo2, Users } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { Modal } from "@/components/ui/Modal";
import { EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL, REVIEW_STATUS_LABEL, type ReviewStatusKey } from "@/lib/labels";
import styles from "./SportSelection.module.css";

export interface SelectionEvent {
  id: string;
  code: string;
  nameTh: string;
  gender: keyof typeof EVENT_GENDER_LABEL;
  format: keyof typeof EVENT_FORMAT_LABEL;
  minAthletes: number;
  maxAthletes: number;
  minAge: number | null;
  locked: boolean;
  isOpen: boolean;
  entry: { id: string; status: ReviewStatusKey; reviewNote: string | null; athleteCount: number } | null;
}

interface Props {
  action: FormAction;
  events: SelectionEvent[];
  sportOpen: boolean;
}

export function SportSelectionForm({ action, events, sportOpen }: Props) {
  const initial = useMemo(() => new Set(events.filter((e) => e.entry).map((e) => e.id)), [events]);
  const [selected, setSelected] = useState<Set<string>>(initial);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const withdrawing = events.filter((e) => e.entry && !selected.has(e.id) && e.entry.athleteCount > 0);
  const dirty = events.some((e) => initial.has(e.id) !== selected.has(e.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <ActionForm action={action} key={formKey} id="sport-selection">
      <div className="card">
        <div className="card-header">
          <h2>
            <ClipboardList size={20} /> เลือกรายการแข่งขันที่ต้องการส่ง
          </h2>
          <span className="small muted">
            เลือกแล้ว {selected.size} จาก {events.length} รายการ
          </span>
        </div>
        <ul className={styles.list}>
          {events.map((e) => {
            const checked = selected.has(e.id);
            return (
              <li key={e.id} className={`${styles.item} ${checked ? styles.checked : ""} ${e.locked ? styles.locked : ""}`}>
                <label className={styles.label}>
                  <span className="switch">
                    <input type="checkbox" name="eventIds" value={e.id} checked={checked} disabled={e.locked} onChange={() => toggle(e.id)} aria-describedby={`ev-${e.id}-meta`} />
                    <span className="switch-track" />
                  </span>
                  <span className={styles.info}>
                    <span className={styles.name}>{e.nameTh}</span>
                    <span id={`ev-${e.id}-meta`} className={styles.meta}>
                      {EVENT_GENDER_LABEL[e.gender]} · {EVENT_FORMAT_LABEL[e.format]} · นักกีฬา {e.minAthletes === e.maxAthletes ? e.minAthletes : `${e.minAthletes}–${e.maxAthletes}`} คน
                      {e.minAge ? ` · อายุ ${e.minAge} ปีขึ้นไป` : ""}
                    </span>
                  </span>
                </label>
                <div className={styles.side}>
                  {e.entry ? (
                    <>
                      <span className={`badge ${statusTone(e.entry.status)}`}>{REVIEW_STATUS_LABEL[e.entry.status]}</span>
                      <span className="small muted row" style={{ gap: 4 }}>
                        <Users size={14} /> {e.entry.athleteCount} คน
                      </span>
                    </>
                  ) : (
                    <span className="badge">ยังไม่ส่ง</span>
                  )}
                  {e.locked && (
                    <span className="small muted row" style={{ gap: 4 }} title={!e.isOpen ? "ปิดรับสมัคร" : "อยู่ระหว่าง/ผ่านการตรวจสอบ"}>
                      <Lock size={13} /> {!e.isOpen ? "ปิดรับสมัคร" : "ล็อก"}
                    </span>
                  )}
                </div>
                {e.entry?.reviewNote && <p className={styles.note}>เหตุผลจากผู้ตรวจสอบ: {e.entry.reviewNote}</p>}
                {/* Locked & selected events are re-sent so the server sees the full selection. */}
                {e.locked && checked && <input type="hidden" name="eventIds" value={e.id} />}
              </li>
            );
          })}
        </ul>
        <div className="card-footer row-between">
          <Link href="/backend/submissions" className="btn btn-ghost">
            <ClipboardList size={16} /> ดูรายการที่ส่ง
          </Link>
          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={!dirty}
              onClick={() => {
                setSelected(new Set(initial));
                setFormKey((k) => k + 1);
              }}
            >
              <Undo2 size={16} /> ยกเลิก
            </button>
            {withdrawing.length > 0 ? (
              <button type="button" className="btn btn-primary" disabled={!sportOpen || !dirty} onClick={() => setConfirmOpen(true)}>
                <Save size={16} /> บันทึก
              </button>
            ) : (
              <SubmitButton disabled={!sportOpen || !dirty}>
                <Save size={16} /> บันทึก
              </SubmitButton>
            )}
          </div>
        </div>
      </div>
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="ยืนยันการยกเลิกรายการ"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setConfirmOpen(false)}>
              กลับไปแก้ไข
            </button>
            <button
              type="button"
              className="btn btn-danger-solid"
              onClick={() => {
                setConfirmOpen(false);
                (document.getElementById("sport-selection") as HTMLFormElement | null)?.requestSubmit();
              }}
            >
              ยืนยันและบันทึก
            </button>
          </>
        }
      >
        <p>รายการต่อไปนี้มีนักกีฬาลงทะเบียนไว้แล้ว หากยกเลิก รายชื่อนักกีฬาในรายการจะถูกยกเลิกด้วย</p>
        <ul>
          {withdrawing.map((e) => (
            <li key={e.id}>
              {e.nameTh} ({e.entry?.athleteCount} คน)
            </li>
          ))}
        </ul>
      </Modal>
    </ActionForm>
  );
}

function statusTone(s: ReviewStatusKey) {
  return { APPLIED: "badge-primary", DRAFT: "", SUBMITTED: "badge-info", PENDING: "badge-warning", APPROVED: "badge-success", REJECTED: "badge-danger", REVISION_REQUIRED: "badge-gold" }[s];
}
