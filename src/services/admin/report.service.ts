import "server-only";
import { TEAM_OFFICIAL, TEAM_REG } from "@/lib/registration-filters";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { SETTING_KEYS } from "@/lib/settings";
import {
  calculateAge, EVENT_GENDER_LABEL, formatThaiDate, fullName, GENDER_LABEL, POSITION_LABEL, REVIEW_STATUS_LABEL, ROLE_LABEL, USER_STATUS_LABEL,
} from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import type { SessionUser } from "@/lib/auth";

const log = createLogger("AdminReportService");

/** Summary per sport: universities entered, athletes, approved. */
export async function getSportSummary() {
  log.start("getSportSummary");
  const sports = await prisma.sport.findMany({
    where: { deletedAt: null },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true, code: true, nameTh: true,
      events: {
        where: { deletedAt: null },
        select: {
          id: true, nameTh: true, gender: true,
          entries: { where: { deletedAt: null }, select: { universityId: true, status: true, _count: { select: { registrations: { where: TEAM_REG } } } } },
        },
      },
      _count: { select: { officials: { where: TEAM_OFFICIAL } } },
    },
  });
  const rows = sports.map((s) => {
    const entries = s.events.flatMap((e) => e.entries);
    return {
      id: s.id,
      code: s.code,
      nameTh: s.nameTh,
      eventCount: s.events.length,
      universities: new Set(entries.map((e) => e.universityId)).size,
      entries: entries.length,
      approvedEntries: entries.filter((e) => e.status === "APPROVED").length,
      athletes: entries.reduce((n, e) => n + e._count.registrations, 0),
      officials: s._count.officials,
    };
  });
  log.end("getSportSummary", { count: rows.length });
  return rows;
}

// ─────────────── CSV exports ───────────────

function csv(rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    // Neutralise spreadsheet formula injection.
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
}

export type ExportType = "accounts" | "athletes" | "officials" | "entries" | "sports";

export async function buildExport(admin: SessionUser, type: ExportType): Promise<{ filename: string; body: string }> {
  log.start("buildExport", { type });
  let rows: (string | number | null)[][] = [];

  if (type === "accounts") {
    const users = await prisma.user.findMany({ where: { deletedAt: null }, include: { university: true }, orderBy: [{ role: "asc" }, { username: "asc" }] });
    rows = [
      ["รหัสมหาวิทยาลัย", "มหาวิทยาลัย", "ชื่อผู้ใช้", "ชื่อที่แสดง", "บทบาท", "สถานะ", "ต้องเปลี่ยนรหัสผ่าน", "เข้าสู่ระบบล่าสุด"],
      ...users.map((u) => [
        u.university?.code ?? "-", u.university?.nameTh ?? "ส่วนกลาง", u.username, u.displayName, ROLE_LABEL[u.role], USER_STATUS_LABEL[u.status],
        u.mustChangePassword ? "ใช่" : "ไม่", formatThaiDate(u.lastLoginAt, true),
      ]),
    ];
  } else if (type === "athletes") {
    const regs = await prisma.athleteRegistration.findMany({
      where: { ...TEAM_REG, person: { deletedAt: null } },
      include: { university: true, person: true, entry: { include: { sportEvent: { include: { sport: true } } } } },
      orderBy: [{ university: { code: "asc" } }, { entry: { sportEvent: { code: "asc" } } }],
    });
    rows = [
      ["มหาวิทยาลัย", "ชนิดกีฬา", "รายการแข่งขัน", "ชื่อ-นามสกุล", "เพศ", "อายุ", "เลขประจำตัวประชาชน (ปกปิด)", "โทรศัพท์", "สถานะ", "เหตุผล"],
      ...regs.map((r) => [
        r.university.nameTh, r.entry.sportEvent.sport.nameTh, r.entry.sportEvent.nameTh, fullName(r.person), GENDER_LABEL[r.person.gender],
        calculateAge(r.person.birthDate), maskNationalId(r.person.nationalIdLast4), r.person.phone, REVIEW_STATUS_LABEL[r.status], r.reviewNote,
      ]),
    ];
  } else if (type === "officials") {
    const items = await prisma.teamOfficial.findMany({
      where: { ...TEAM_OFFICIAL, person: { deletedAt: null } },
      include: { university: true, person: true, sport: true },
      orderBy: [{ university: { code: "asc" } }, { sport: { sortOrder: "asc" } }],
    });
    rows = [
      ["มหาวิทยาลัย", "ชนิดกีฬา", "ตำแหน่ง", "ชื่อ-นามสกุล", "เพศ", "โทรศัพท์", "สถานะ", "เหตุผล"],
      ...items.map((o) => [
        o.university.nameTh, o.sport.nameTh, POSITION_LABEL[o.position], fullName(o.person), GENDER_LABEL[o.person.gender], o.person.phone, REVIEW_STATUS_LABEL[o.status], o.reviewNote,
      ]),
    ];
  } else if (type === "entries") {
    const entries = await prisma.universitySportEntry.findMany({
      where: { deletedAt: null },
      include: { university: true, sportEvent: { include: { sport: true } }, _count: { select: { registrations: { where: TEAM_REG } } } },
      orderBy: [{ university: { code: "asc" } }, { sportEvent: { code: "asc" } }],
    });
    rows = [
      ["มหาวิทยาลัย", "ชนิดกีฬา", "รายการแข่งขัน", "ประเภท", "จำนวนนักกีฬา", "สถานะ", "วันที่ส่ง", "เหตุผล"],
      ...entries.map((e) => [
        e.university.nameTh, e.sportEvent.sport.nameTh, e.sportEvent.nameTh, EVENT_GENDER_LABEL[e.sportEvent.gender], e._count.registrations,
        REVIEW_STATUS_LABEL[e.status], formatThaiDate(e.submittedAt, true), e.reviewNote,
      ]),
    ];
  } else {
    const summary = await getSportSummary();
    rows = [
      ["รหัส", "ชนิดกีฬา", "จำนวนรายการย่อย", "มหาวิทยาลัยที่ส่ง", "รายการที่ส่ง", "รายการที่อนุมัติ", "นักกีฬา", "ผู้ควบคุมทีม/ผู้ฝึกสอน"],
      ...summary.map((s) => [s.code, s.nameTh, s.eventCount, s.universities, s.entries, s.approvedEntries, s.athletes, s.officials]),
    ];
  }

  await writeAudit({ userId: admin.id, action: "EXPORT_CSV", entityType: "Report", entityId: type, details: { rows: rows.length - 1 } });
  const stamp = new Date().toISOString().slice(0, 10);
  const result = { filename: `takasila2027-${type}-${stamp}.csv`, body: csv(rows) };
  log.end("buildExport", { type, rows: rows.length - 1 });
  return result;
}

// ─────────────── Settings & audit ───────────────

export async function saveSettings(
  admin: SessionUser,
  input: { announcement: string; maxUploadMb: number },
) {
  log.start("saveSettings", input);
  const pairs: [string, boolean | string | number | null][] = [
    [SETTING_KEYS.announcement, input.announcement],
    [SETTING_KEYS.maxUploadMb, input.maxUploadMb],
  ];
  await prisma.$transaction(
    pairs.map(([key, value]) =>
      prisma.systemSetting.upsert({
        where: { key },
        update: { value: value ?? "", updatedById: admin.id },
        create: { key, value: value ?? "", updatedById: admin.id },
      }),
    ),
  );
  await writeAudit({ userId: admin.id, action: "SETTINGS_UPDATED", entityType: "SystemSetting", details: input });
  log.end("saveSettings");
}

export async function listRecentAudit(limit = 30) {
  log.start("listRecentAudit", { limit });
  const rows = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { user: { select: { username: true } }, university: { select: { shortName: true } } },
  });
  log.end("listRecentAudit", { count: rows.length });
  return rows;
}
