"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { ActionForm } from "@/components/forms/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatThaiDate, type ReviewStatusKey } from "@/lib/labels";
import { submitEntriesAction } from "@/features/registration/actions";
import { EmptyState } from "@/components/ui/EmptyState";
import Link from "next/link";

export interface SubmissionRow {
  id: string;
  sportName: string;
  eventName: string;
  athleteCount: number;
  minAthletes: number;
  maxAthletes: number;
  status: ReviewStatusKey;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
}

const SUBMITTABLE: ReviewStatusKey[] = ["DRAFT", "REVISION_REQUIRED"];

export function SubmitEntriesForm({ rows }: { rows: SubmissionRow[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const submittable = rows.filter((r) => SUBMITTABLE.includes(r.status));
  const allChecked = submittable.length > 0 && selected.length === submittable.length;

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  if (rows.length === 0) {
    return (
      <EmptyState
        title="ยังไม่มีรายการที่ส่งเข้าร่วม"
        description="เริ่มต้นโดยเลือกชนิดกีฬาและรายการแข่งขันที่ต้องการส่ง"
        action={
          <Link href="/backend/sports" className="btn btn-primary">
            ไปหน้ากีฬาที่เปิดแข่งขัน
          </Link>
        }
      />
    );
  }

  return (
    <ActionForm action={submitEntriesAction} onSuccess={() => setSelected([])} id="submit-entries">
      <div className="bulk-bar">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={allChecked}
            disabled={submittable.length === 0}
            onChange={() => setSelected(allChecked ? [] : submittable.map((r) => r.id))}
          />
          <span>เลือกรายการที่ส่งได้ทั้งหมด ({submittable.length})</span>
        </label>
        <span className="small muted" style={{ flex: 1 }}>
          ส่งได้เฉพาะรายการสถานะ “ฉบับร่าง” หรือ “ส่งกลับแก้ไข” ที่มีนักกีฬาครบตามจำนวนขั้นต่ำ
        </span>
        <ConfirmButton
          className="btn btn-primary btn-sm"
          tone="primary"
          title="ยืนยันการส่งรายการ"
          message={`ต้องการส่ง ${selected.length} รายการเพื่อให้ผู้ดูแลระบบตรวจสอบใช่หรือไม่? เมื่ออยู่ระหว่างตรวจสอบจะไม่สามารถแก้ไขได้`}
          confirmText="ยืนยันการส่ง"
          disabled={selected.length === 0}
        >
          <Send size={15} /> ส่งรายการที่เลือก ({selected.length})
        </ConfirmButton>
      </div>
      <div className="table-wrap">
        <table className="table table-stack">
          <thead>
            <tr>
              <th className="col-check">
                <span className="sr-only">เลือก</span>
              </th>
              <th>ชนิดกีฬา</th>
              <th>รายการแข่งขัน</th>
              <th className="num">ผู้สมัคร</th>
              <th>สถานะการส่ง</th>
              <th>วันที่ส่ง</th>
              <th>สถานะการตรวจสอบ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const canSubmit = SUBMITTABLE.includes(r.status);
              const enough = r.athleteCount >= r.minAthletes;
              return (
                <tr key={r.id}>
                  <td className="col-check" data-label="">
                    {canSubmit && (
                      <input
                        type="checkbox"
                        name="entryIds"
                        value={r.id}
                        aria-label={`เลือก ${r.sportName} ${r.eventName}`}
                        checked={selected.includes(r.id)}
                        onChange={() => toggle(r.id)}
                        style={{ width: 18, height: 18, accentColor: "var(--c-primary)" }}
                      />
                    )}
                  </td>
                  <td data-label="ชนิดกีฬา" className="cell-title">
                    {r.sportName}
                  </td>
                  <td data-label="รายการแข่งขัน">{r.eventName}</td>
                  <td data-label="ผู้สมัคร" className="num">
                    <span style={{ color: enough ? undefined : "var(--c-danger)", fontWeight: 600 }}>{r.athleteCount}</span>
                    <span className="cell-sub">
                      {" "}
                      / {r.minAthletes === r.maxAthletes ? r.minAthletes : `${r.minAthletes}–${r.maxAthletes}`}
                    </span>
                  </td>
                  <td data-label="สถานะการส่ง">
                    {r.status === "DRAFT" ? <span className="badge">ยังไม่ส่ง</span> : <span className="badge badge-info">ส่งแล้ว</span>}
                  </td>
                  <td data-label="วันที่ส่ง" className="nowrap">
                    {formatThaiDate(r.submittedAt, true)}
                  </td>
                  <td data-label="สถานะการตรวจสอบ">
                    <div className="stack" style={{ gap: 4 }}>
                      <StatusBadge status={r.status} />
                      {r.reviewNote && <span className="small" style={{ color: "#6e4100", textAlign: "left" }}>เหตุผล: {r.reviewNote}</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </ActionForm>
  );
}
