import { z } from "zod";

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "กรุณากรอกชื่อผู้ใช้")
    .max(64, "ชื่อผู้ใช้ยาวเกินไป")
    .regex(/^[a-z0-9._-]+$/, "ชื่อผู้ใช้ประกอบด้วย a-z, 0-9, จุด, ขีด เท่านั้น"),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน").max(256, "รหัสผ่านยาวเกินไป"),
  remember: z.enum(["on"]).optional(),
});

export const passwordPolicy = z
  .string()
  .min(10, "รหัสผ่านต้องมีอย่างน้อย 10 ตัวอักษร")
  .max(128, "รหัสผ่านต้องไม่เกิน 128 ตัวอักษร")
  .regex(/[a-z]/, "ต้องมีตัวอักษรภาษาอังกฤษพิมพ์เล็กอย่างน้อย 1 ตัว")
  .regex(/[A-Z]/, "ต้องมีตัวอักษรภาษาอังกฤษพิมพ์ใหญ่อย่างน้อย 1 ตัว")
  .regex(/[0-9]/, "ต้องมีตัวเลขอย่างน้อย 1 ตัว");

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "กรุณากรอกรหัสผ่านปัจจุบัน").max(256),
    newPassword: passwordPolicy,
    confirmPassword: z.string().min(1, "กรุณายืนยันรหัสผ่านใหม่"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "รหัสผ่านใหม่และการยืนยันไม่ตรงกัน",
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    path: ["newPassword"],
    message: "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม",
  });
