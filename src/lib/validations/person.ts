import { z } from "zod";
import { isValidThaiNationalId, normalizeNationalId } from "@/lib/thai-id";
import { NAME_PREFIXES, POSITIONS } from "@/lib/labels";
import { uuidSchema } from "@/lib/validations/common";

const thaiOrEnglishName = z
  .string()
  .trim()
  .min(1, "กรุณากรอกข้อมูล")
  .max(100, "ข้อความยาวเกินไป")
  .regex(/^[\p{L}\p{M}.' -]+$/u, "กรอกได้เฉพาะตัวอักษร");

export const nationalIdSchema = z
  .string({ error: "กรุณากรอกเลขประจำตัวประชาชน" })
  .transform(normalizeNationalId)
  .refine((v) => /^\d{13}$/.test(v), "เลขประจำตัวประชาชนต้องเป็นตัวเลข 13 หลัก")
  .refine(isValidThaiNationalId, "เลขประจำตัวประชาชนไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง");

/** On edit, an empty national ID field means "keep the current value". */
export const optionalNationalIdSchema = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v : undefined))
  .pipe(nationalIdSchema.optional());

export const personBaseSchema = z.object({
  nationalId: nationalIdSchema,
  prefix: z.enum(NAME_PREFIXES, { error: "กรุณาเลือกคำนำหน้า" }),
  firstName: thaiOrEnglishName,
  lastName: thaiOrEnglishName,
  gender: z.enum(["MALE", "FEMALE"], { error: "กรุณาเลือกเพศ" }),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => v === "" || /^0\d{8,9}$/.test(v), "เบอร์โทรศัพท์ไม่ถูกต้อง (เช่น 0812345678)")
    .optional()
    .transform((v) => (v ? v : null)),
});

const birthDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "กรุณาระบุวันเกิด")
  .transform((v) => new Date(`${v}T00:00:00Z`))
  .refine((d) => !Number.isNaN(d.getTime()), "วันเกิดไม่ถูกต้อง")
  .refine((d) => d.getTime() < Date.now(), "วันเกิดต้องเป็นวันที่ในอดีต")
  .refine((d) => d.getUTCFullYear() > 1930, "วันเกิดไม่ถูกต้อง");

export const athleteFormSchema = personBaseSchema.extend({
  birthDate: birthDateSchema,
  entryIds: z.array(uuidSchema).min(1, "กรุณาเลือกรายการแข่งขันอย่างน้อย 1 รายการ").max(20),
});

export type AthleteFormInput = z.infer<typeof athleteFormSchema>;

export const officialFormSchema = personBaseSchema.extend({
  birthDate: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(birthDateSchema.optional()),
  sportId: uuidSchema,
  position: z.enum(POSITIONS, { error: "กรุณาเลือกตำแหน่ง" }),
});

export type OfficialFormInput = z.infer<typeof officialFormSchema>;

export const athleteUpdateSchema = athleteFormSchema.extend({ nationalId: optionalNationalIdSchema });
export type AthleteUpdateInput = z.infer<typeof athleteUpdateSchema>;

export const officialUpdateSchema = officialFormSchema.extend({ nationalId: optionalNationalIdSchema });
export type OfficialUpdateInput = z.infer<typeof officialUpdateSchema>;

/** Public self-registration form: athlete data + explicit PDPA consent. */
/** Google account e-mail for athlete / team-manager sign-in; empty = none. */
export const loginEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "อีเมลยาวเกินไป")
  .optional()
  .transform((v) => v || null)
  .pipe(z.email("รูปแบบอีเมลไม่ถูกต้อง เช่น name@gmail.com").nullable());

export const selfRegisterSchema = athleteFormSchema.extend({
  email: loginEmailSchema,
  consent: z.literal("on", { error: "กรุณาอ่านและให้ความยินยอมในการเก็บรวบรวมข้อมูลส่วนบุคคล" }),
});
export type SelfRegisterInput = z.infer<typeof selfRegisterSchema>;

/** Public self-registration as team manager / controller / coach (one sport + position). */
export const selfRegisterOfficialSchema = officialFormSchema.extend({
  email: loginEmailSchema,
  consent: z.literal("on", { error: "กรุณาอ่านและให้ความยินยอมในการเก็บรวบรวมข้อมูลส่วนบุคคล" }),
});
export type SelfRegisterOfficialInput = z.infer<typeof selfRegisterOfficialSchema>;
