/** Thai display labels for enums. Safe to import from client components. */

export const REVIEW_STATUS_LABEL = {
  APPLIED: "รอตัวแทนคัดเลือก",
  DRAFT: "ฉบับร่าง",
  SUBMITTED: "ส่งแล้ว",
  PENDING: "รอตรวจสอบ",
  APPROVED: "อนุมัติแล้ว",
  REJECTED: "ไม่อนุมัติ",
  REVISION_REQUIRED: "ส่งกลับแก้ไข",
} as const;

export type ReviewStatusKey = keyof typeof REVIEW_STATUS_LABEL;
export const REVIEW_STATUSES = Object.keys(REVIEW_STATUS_LABEL) as ReviewStatusKey[];

export const GENDER_LABEL = { MALE: "ชาย", FEMALE: "หญิง" } as const;
export type GenderKey = keyof typeof GENDER_LABEL;

export const EVENT_GENDER_LABEL = { MALE: "ชาย", FEMALE: "หญิง", MIXED: "ผสม", OPEN: "ไม่จำกัดเพศ" } as const;
export type EventGenderKey = keyof typeof EVENT_GENDER_LABEL;

export const EVENT_FORMAT_LABEL = { SINGLE: "เดี่ยว", DOUBLE: "คู่", TEAM: "ทีม" } as const;
export type EventFormatKey = keyof typeof EVENT_FORMAT_LABEL;

export const COMPETITION_FORMAT_LABEL = {
  GROUP_KNOCKOUT: "แบ่งสาย + แพ้คัดออก",
  KNOCKOUT: "แพ้คัดออก",
  ROUND_ROBIN: "พบกันหมด",
  RANKING: "จัดอันดับ / ให้คะแนน",
  MANUAL: "ทีมจัดกำหนดเอง",
} as const;
export type CompetitionFormatKey = keyof typeof COMPETITION_FORMAT_LABEL;
export const COMPETITION_FORMATS = Object.keys(COMPETITION_FORMAT_LABEL) as CompetitionFormatKey[];
export const COMPETITION_FORMAT_HINT: Record<CompetitionFormatKey, string> = {
  GROUP_KNOCKOUT: "แบ่งทีมเป็นสาย แข่งพบกันหมดในสาย แล้วนำอันดับต้นของแต่ละสายเข้ารอบแพ้คัดออก",
  KNOCKOUT: "จับคู่แข่ง แพ้ตกรอบ ผู้ชนะเข้ารอบถัดไป ทีมที่จำนวนไม่ลงตัวจะได้บาย",
  ROUND_ROBIN: "ทุกทีมพบกันครบทุกคู่ จัดอันดับจากผลรวม",
  RANKING: "ทุกทีมแข่ง/แสดงในรอบเดียวกัน แล้วจัดอันดับจากคะแนนหรือเวลา",
  MANUAL: "ระบบไม่จัดให้ — Admin สร้างรอบและคู่แข่งขันเองตามที่ทีมจัดกำหนด",
};

export const STAGE_KIND_LABEL = { GROUP: "แบ่งสาย / พบกันหมด", KNOCKOUT: "แพ้คัดออก", RANKING: "จัดอันดับ", CUSTOM: "รอบอื่น ๆ" } as const;
export type StageKindKey = keyof typeof STAGE_KIND_LABEL;

export const MATCH_STATUS_LABEL = { SCHEDULED: "รอแข่ง", LIVE: "กำลังแข่ง", FINISHED: "จบแล้ว", CANCELLED: "ยกเลิก" } as const;
export const MATCH_RESULT_STATUS_LABEL = {
  NOT_CREATED: "ยังไม่ได้สร้าง", DRAFT: "ฉบับร่าง", SUBMITTED: "รอตรวจสอบ", REVISION_REQUIRED: "ส่งกลับแก้ไข", APPROVED: "อนุมัติแล้ว", PUBLISHED: "เผยแพร่แล้ว", ARCHIVED: "เก็บเข้าคลัง",
} as const;
export const MATCH_RESULT_STATUS_BADGE = {
  NOT_CREATED: "", DRAFT: "", SUBMITTED: "badge-warning", REVISION_REQUIRED: "badge-danger", APPROVED: "badge-primary", PUBLISHED: "badge-success", ARCHIVED: "",
} as const;
export type MatchStatusKey = keyof typeof MATCH_STATUS_LABEL;

/** Date → value for <input type="datetime-local"> in Thailand time (UTC+7, no DST). */
export function toBangkokInputValue(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export const POSITION_LABEL = {
  TEAM_MANAGER: "ผู้จัดการทีม",
  TEAM_CONTROLLER: "ผู้ควบคุมทีม",
  COACH: "ผู้ฝึกสอน",
} as const;
export type PositionKey = keyof typeof POSITION_LABEL;
export const POSITIONS = Object.keys(POSITION_LABEL) as PositionKey[];

export const ROLE_LABEL = {
  ADMIN: "ผู้ดูแลระบบส่วนกลาง",
  UNIVERSITY_ADMIN: "ผู้ประสานงานมหาวิทยาลัย",
  UNIVERSITY_STAFF: "เจ้าหน้าที่มหาวิทยาลัย",
  LIVESCORE: "เจ้าหน้าที่บันทึกผล (Livescore)",
  RESULT_EDITOR: "ผู้จัดทำ Match Result",
  ATHLETE: "นักกีฬา",
  TEAM_MANAGER: "ผู้จัดการทีม",
} as const;
export type RoleKey = keyof typeof ROLE_LABEL;

export const USER_STATUS_LABEL = { ACTIVE: "ใช้งาน", SUSPENDED: "ระงับการใช้งาน" } as const;

export const DOCUMENT_TYPE_LABEL = {
  PHOTO: "รูปถ่าย",
  ID_CARD: "สำเนาบัตรประชาชน",
  STUDENT_CARD: "บัตรนักศึกษา",
  PERSONNEL_PROOF: "หลักฐานการเป็นบุคลากร",
  OTHER: "เอกสารอื่น ๆ",
} as const;
export type DocumentTypeKey = keyof typeof DOCUMENT_TYPE_LABEL;

export const NAME_PREFIXES = ["นาย", "นาง", "นางสาว", "ดร.", "ผศ.", "รศ.", "ศ.", "อ.", "ผศ.ดร.", "รศ.ดร."] as const;

const THAI_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** Thai short date in Buddhist Era, e.g. "6 พ.ย. 2569". Uses Asia/Bangkok. */
export function formatThaiDate(value: Date | string | null | undefined, withTime = false): string {
  if (!value) return "-";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  const bkk = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const date = `${bkk.getUTCDate()} ${THAI_MONTHS[bkk.getUTCMonth()]} ${bkk.getUTCFullYear() + 543}`;
  if (!withTime) return date;
  const hh = String(bkk.getUTCHours()).padStart(2, "0");
  const mm = String(bkk.getUTCMinutes()).padStart(2, "0");
  return `${date} ${hh}:${mm} น.`;
}

/** Age in full years at a reference date (default: now). */
export function calculateAge(birthDate: Date | string | null | undefined, at: Date = new Date()): number | null {
  if (!birthDate) return null;
  const b = typeof birthDate === "string" ? new Date(birthDate) : birthDate;
  if (Number.isNaN(b.getTime())) return null;
  let age = at.getFullYear() - b.getFullYear();
  const m = at.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && at.getDate() < b.getDate())) age--;
  return age;
}

export function fullName(p: { prefix: string; firstName: string; lastName: string }): string {
  return `${p.prefix}${p.firstName} ${p.lastName}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("th-TH").format(n);
}
