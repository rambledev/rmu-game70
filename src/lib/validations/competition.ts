import { z } from "zod";
import { uuidSchema } from "@/lib/validations/common";
import { COMPETITION_FORMATS } from "@/lib/labels";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "ข้อความยาวเกินไป")
    .optional()
    .transform((v) => (v ? v : null));

/** datetime-local value entered in Thailand time → Date (UTC). Empty = not scheduled yet. */
const bangkokDateTime = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), "วันเวลาไม่ถูกต้อง")
  .transform((v) => (v ? new Date(`${v}:00+07:00`) : null));

const optionalEntry = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(uuidSchema.nullable());

export const generateCompetitionSchema = z.object({
  format: z.enum(COMPETITION_FORMATS, { error: "กรุณาเลือกรูปแบบการแข่งขัน" }),
  groupCount: z.coerce.number().int().min(2, "อย่างน้อย 2 สาย").max(16, "ไม่เกิน 16 สาย").optional(),
  advancePerGroup: z.coerce.number().int().min(1, "อย่างน้อย 1 ทีม").max(8, "ไม่เกิน 8 ทีม").optional(),
});
export type GenerateCompetitionInput = z.infer<typeof generateCompetitionSchema>;

export const matchSchema = z
  .object({
    round: z.coerce.number().int().min(1, "รอบต้องมากกว่า 0").max(50),
    homeEntryId: optionalEntry,
    awayEntryId: optionalEntry,
    homeLabel: optionalText(100),
    awayLabel: optionalText(100),
    scheduledAt: bangkokDateTime,
    venue: optionalText(200),
    note: optionalText(500),
  })
  .refine((d) => !d.homeEntryId || d.homeEntryId !== d.awayEntryId, { path: ["awayEntryId"], message: "ทีมทั้งสองฝั่งต้องไม่ซ้ำกัน" });
export type MatchInput = z.infer<typeof matchSchema>;

export const stageSchema = z.object({
  name: z.string().trim().min(1, "กรุณาระบุชื่อรอบ/สาย").max(100),
  kind: z.enum(["GROUP", "KNOCKOUT", "RANKING", "CUSTOM"], { error: "กรุณาเลือกประเภท" }),
  scheduledAt: bangkokDateTime,
  venue: optionalText(200),
});
export type StageInput = z.infer<typeof stageSchema>;

export const sportFormatsSchema = z.object({
  formats: z.array(z.enum(COMPETITION_FORMATS)).min(1, "เลือกอย่างน้อย 1 รูปแบบ"),
});

/** One fixture's date/time and venue (editable even after the programme is saved). */
export const matchScheduleSchema = z.object({ scheduledAt: bangkokDateTime, venue: optionalText(200) });
export type MatchScheduleInput = z.infer<typeof matchScheduleSchema>;

/** Plans start times for the event's fixtures from the match length in its rules. */
export const autoScheduleSchema = z.object({
  start: bangkokDateTime.refine((v) => v !== null, "กรุณาระบุวันเวลาเริ่ม"),
  courts: z.coerce.number().int().min(1, "อย่างน้อย 1 สนาม").max(20, "ไม่เกิน 20 สนาม"),
  bufferMinutes: z.coerce.number().int().min(0).max(240),
  venue: optionalText(200),
  onlyEmpty: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});
export type AutoScheduleInput = z.infer<typeof autoScheduleSchema>;
