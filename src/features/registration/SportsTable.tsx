"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Eye } from "lucide-react";
import { OpenBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL, type ReviewStatusKey } from "@/lib/labels";

export interface SportRow {
  id: string;
  code: string;
  nameTh: string;
  isOpen: boolean;
  eventCount: number;
  enteredCount: number;
  events: {
    id: string;
    nameTh: string;
    gender: keyof typeof EVENT_GENDER_LABEL;
    format: keyof typeof EVENT_FORMAT_LABEL;
    minAthletes: number;
    maxAthletes: number;
    minAge: number | null;
    maxAge: number | null;
    isOpen: boolean;
    entryStatus: ReviewStatusKey | null;
  }[];
}

/** Sports list with an expandable sub-event row per sport. */
export function SportsTable({ sports }: { sports: SportRow[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const allOpen = expanded.size === sports.length;

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
      <div className="row-between" style={{ padding: "12px 22px", borderBottom: "1px solid var(--c-border)" }}>
        <span className="small muted">ชนิดกีฬา {sports.length} หมวด</span>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setExpanded(allOpen ? new Set() : new Set(sports.map((s) => s.id)))}>
          {allOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />} {allOpen ? "ซ่อนรายการย่อยทั้งหมด" : "แสดงรายการย่อยทั้งหมด"}
        </button>
      </div>
      <div className="table-wrap">
        <table className="table table-stack">
          <thead>
            <tr>
              <th style={{ width: 70 }}>ลำดับ</th>
              <th>ชนิดกีฬา</th>
              <th className="num">รายการย่อย</th>
              <th className="num">รายการที่ส่ง</th>
              <th>สถานะ</th>
              <th className="text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {sports.map((s, i) => {
              const open = expanded.has(s.id);
              return (
                <Fragment key={s.id}>
                  <tr>
                    <td data-label="ลำดับ">{i + 1}</td>
                    <td data-label="ชนิดกีฬา">
                      <div className="cell-title">{s.nameTh}</div>
                      <div className="cell-sub">{s.code}</div>
                    </td>
                    <td data-label="รายการย่อย" className="num">{s.eventCount}</td>
                    <td data-label="รายการที่ส่ง" className="num">
                      {s.enteredCount > 0 ? <span className="badge badge-primary badge-plain">{s.enteredCount} รายการ</span> : <span className="muted">-</span>}
                    </td>
                    <td data-label="สถานะ">
                      <OpenBadge open={s.isOpen} />
                    </td>
                    <td className="text-right" data-label="">
                      <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                        <button type="button" className="btn btn-sm" onClick={() => toggle(s.id)} aria-expanded={open} aria-controls={`events-${s.id}`} disabled={s.eventCount === 0}>
                          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />} {open ? "ซ่อนรายการย่อย" : "แสดงรายการย่อย"}
                        </button>
                        <Link href={`/backend/sports/${s.id}`} className="btn btn-sm btn-primary">
                          <Eye size={15} /> ส่งรายการ
                        </Link>
                      </div>
                    </td>
                  </tr>
                  {open && (
                    <tr id={`events-${s.id}`}>
                      <td colSpan={6} style={{ background: "var(--c-surface-2)", padding: "10px 22px 14px" }}>
                        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
                          {s.events.map((e, j) => (
                            <li key={e.id} className="row-between" style={{ background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: 10, padding: "8px 14px", textAlign: "left" }}>
                              <span>
                                <span className="muted small">{j + 1}.</span> <span className="cell-title">{e.nameTh}</span>{" "}
                                <span className="cell-sub">
                                  · {EVENT_GENDER_LABEL[e.gender]} · {EVENT_FORMAT_LABEL[e.format]} · {e.minAthletes === e.maxAthletes ? e.minAthletes : `${e.minAthletes}–${e.maxAthletes}`} คน
                                  {e.minAge ? ` · อายุ ${e.minAge} ปีขึ้นไป` : ""}
                                  {e.maxAge ? ` · อายุไม่เกิน ${e.maxAge} ปี` : ""}
                                </span>
                              </span>
                              <span className="row" style={{ gap: 6 }}>
                                {e.entryStatus ? <StatusBadge status={e.entryStatus} /> : <span className="badge">ยังไม่ส่ง</span>}
                                {!e.isOpen && <OpenBadge open={false} />}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
