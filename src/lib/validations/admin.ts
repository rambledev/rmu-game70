import { z } from "zod";
import { uuidSchema } from "@/lib/validations/common";
import { coordsFromMapsUrl, isGoogleMapsUrl } from "@/lib/geo";

const checkbox = z
  .enum(["on", "true", "false"])
  .optional()
  .transform((v) => v === "on" || v === "true");

const optionalInt = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === "" ? null : Number(v)))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 999), "กรุณากรอกตัวเลขจำนวนเต็ม 0-999");

export const universitySchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,16}$/, "รหัสใช้ A-Z, 0-9 ความยาว 3-16 ตัว"),
  nameTh: z.string().trim().min(3, "กรุณากรอกชื่อมหาวิทยาลัย").max(200),
  nameEn: z.string().trim().max(200).optional().transform((v) => v || null),
  shortName: z.string().trim().min(2, "กรุณากรอกชื่อย่อ").max(32),
  province: z.string().trim().min(2, "กรุณากรอกจังหวัด").max(100),
  isActive: checkbox,
});

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,64}$/, "ชื่อผู้ใช้ใช้ a-z, 0-9, จุด, ขีด ความยาว 3-64 ตัว"),
  displayName: z.string().trim().min(2, "กรุณากรอกชื่อที่แสดง").max(200),
  role: z.enum(["ADMIN", "UNIVERSITY_ADMIN", "UNIVERSITY_STAFF", "LIVESCORE", "RESULT_EDITOR"]),
  universityId: z
    .string()
    .optional()
    .transform((v) => v || null)
    .pipe(uuidSchema.nullable()),
}).refine((d) => d.role === "ADMIN" || d.role === "LIVESCORE" || d.role === "RESULT_EDITOR" || d.universityId !== null, {
  path: ["universityId"],
  message: "บัญชีมหาวิทยาลัยต้องระบุมหาวิทยาลัย",
});

export const sportSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,16}$/, "รหัสใช้ A-Z, 0-9 ความยาว 3-16 ตัว"),
  nameTh: z.string().trim().min(2, "กรุณากรอกชื่อกีฬา").max(200),
  nameEn: z.string().trim().max(200).optional().transform((v) => v || null),
  description: z.string().trim().max(2000).optional().transform((v) => v || null),
  maxEventsPerAthlete: optionalInt,
  maxOfficials: z.coerce.number().int().min(0, "ต้องไม่ติดลบ").max(50, "ไม่เกิน 50"),
  sortOrder: z.coerce.number().int().min(0).max(9999),
  isOpen: checkbox,
});

export const sportEventSchema = z
  .object({
    sportId: uuidSchema,
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,24}$/, "รหัสใช้ A-Z, 0-9, - ความยาว 3-24 ตัว"),
    nameTh: z.string().trim().min(2, "กรุณากรอกชื่อรายการ").max(200),
    gender: z.enum(["MALE", "FEMALE", "MIXED", "OPEN"]),
    format: z.enum(["SINGLE", "DOUBLE", "TEAM"]),
    minAthletes: z.coerce.number().int().min(1, "อย่างน้อย 1 คน").max(200),
    maxAthletes: z.coerce.number().int().min(1, "อย่างน้อย 1 คน").max(200),
    minAge: optionalInt,
    maxAge: optionalInt,
    sortOrder: z.coerce.number().int().min(0).max(9999),
    scoringType: z.enum(["GOALS", "SETS", "POINTS", "HALF_POINTS", "RANK_LOW", "RANK_HIGH"]),
    isOpen: checkbox,
  })
  .refine((d) => d.maxAthletes >= d.minAthletes, {
    path: ["maxAthletes"],
    message: "จำนวนสูงสุดต้องไม่น้อยกว่าจำนวนขั้นต่ำ",
  })
  .refine((d) => d.minAge === null || d.maxAge === null || d.maxAge >= d.minAge, {
    path: ["maxAge"],
    message: "อายุสูงสุดต้องไม่น้อยกว่าอายุต่ำสุด",
  });

export const reviewSchema = z
  .object({
    ids: z.array(uuidSchema).min(1, "กรุณาเลือกรายการ").max(500),
    status: z.enum(["PENDING", "APPROVED", "REJECTED", "REVISION_REQUIRED"], { error: "สถานะไม่ถูกต้อง" }),
    note: z.string().trim().max(1000, "เหตุผลยาวเกินไป").optional().transform((v) => v || null),
  })
  .refine((d) => !(d.status === "REJECTED" || d.status === "REVISION_REQUIRED") || d.note, {
    path: ["note"],
    message: "กรุณาระบุเหตุผลเมื่อไม่อนุมัติหรือส่งกลับแก้ไข",
  });

export const settingsSchema = z.object({
  announcement: z.string().trim().max(1000, "ข้อความยาวเกินไป").optional().transform((v) => v ?? ""),
  maxUploadMb: z.coerce.number().int().min(1, "อย่างน้อย 1 MB").max(5, "ไม่เกิน 5 MB"),
});

const coordinate = (min: number, max: number, label: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === "" ? null : Number(v.trim())))
    .refine((v) => v === null || (Number.isFinite(v) && v >= min && v <= max), `${label}ต้องอยู่ระหว่าง ${min} ถึง ${max}`);

export const venueSchema = z
  .object({
    name: z.string().trim().min(2, "กรุณากรอกชื่อสถานที่").max(200),
    description: z.string().trim().max(2000).optional().transform((v) => v || null),
    mapUrl: z
      .string()
      .trim()
      .max(500, "ลิงก์ยาวเกินไป")
      .optional()
      .transform((v) => v || null)
      .refine((v) => v === null || isGoogleMapsUrl(v), "กรุณาใช้ลิงก์ Google Maps (https://maps.app.goo.gl/… หรือ https://www.google.com/maps/…)"),
    latitude: coordinate(-90, 90, "ละติจูด"),
    longitude: coordinate(-180, 180, "ลองจิจูด"),
    sportIds: z.array(uuidSchema).max(50).default([]),
    removeImage: checkbox,
  })
  .refine((v) => (v.latitude === null) === (v.longitude === null), { path: ["longitude"], message: "กรุณากรอกทั้งละติจูดและลองจิจูด หรือเว้นว่างทั้งคู่" })
  // Empty coordinates are filled from the link when it carries them.
  .transform((v) => (v.latitude === null && v.mapUrl ? { ...v, ...(coordsFromMapsUrl(v.mapUrl) ?? {}) } : v));

const optionalUni = z
  .string()
  .optional()
  .transform((v) => v || null)
  .refine((v) => v === null || uuidSchema.safeParse(v).success, "ไม่พบมหาวิทยาลัย");

/** Medals of one event: gold, silver, up to two bronze; a university wins at most one medal per event. */
export const eventMedalsSchema = z
  .object({ gold: optionalUni, silver: optionalUni, bronze1: optionalUni, bronze2: optionalUni })
  .superRefine((v, ctx) => {
    const seen = new Map<string, string>();
    for (const key of ["gold", "silver", "bronze1", "bronze2"] as const) {
      const id = v[key];
      if (!id) continue;
      if (seen.has(id)) ctx.addIssue({ code: "custom", path: [key], message: "มหาวิทยาลัยเดียวกันได้เหรียญในรายการนี้ได้เพียงเหรียญเดียว" });
      seen.set(id, key);
    }
    if (v.bronze2 && !v.bronze1) ctx.addIssue({ code: "custom", path: ["bronze1"], message: "กรุณาเลือกเหรียญทองแดงที่ 1 ก่อน" });
  });

/** University coordinator: the university and the Google account e-mail of its representative. */
export const coordinatorSchema = z.object({
  universityId: z.uuid("กรุณาเลือกมหาวิทยาลัย"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "อีเมลยาวเกินไป")
    .pipe(z.email("รูปแบบอีเมลไม่ถูกต้อง เช่น name@gmail.com")),
});

const optionalText = (max: number) => z.string().trim().max(max, `ยาวเกิน ${max} ตัวอักษร`).optional().transform((v) => v || null);

export const newsSchema = z.object({
  category: z.enum(["PRESS", "HIGHLIGHT", "ANNOUNCEMENT"], { message: "กรุณาเลือกประเภทข่าว" }),
  titleTh: z.string().trim().min(5, "กรุณากรอกหัวข้อข่าว").max(300, "หัวข้อยาวเกิน 300 ตัวอักษร"),
  titleEn: optionalText(300),
  leadTh: z.string().trim().min(10, "กรุณากรอกเนื้อหาย่อ").max(1000, "เนื้อหาย่อยาวเกิน 1,000 ตัวอักษร"),
  leadEn: optionalText(1000),
  bodyTh: z.string().trim().min(10, "กรุณากรอกเนื้อหาข่าว").max(20000, "เนื้อหายาวเกินไป"),
  bodyEn: optionalText(20000),
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "กรุณาเลือกวันที่เผยแพร่"),
  removeImage: checkbox,
});
