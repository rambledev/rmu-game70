import { z } from "zod";
import { REVIEW_STATUSES } from "@/lib/labels";

export const uuidSchema = z.uuid({ error: "รหัสอ้างอิงไม่ถูกต้อง" });

export const reviewStatusSchema = z.enum(REVIEW_STATUSES as [string, ...string[]]);

/** Converts FormData to a plain object; repeated keys become arrays. Files are dropped. */
export function formDataToObject(formData: FormData, arrayKeys: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const values = formData.getAll(key).filter((v): v is string => typeof v === "string");
    if (arrayKeys.includes(key)) out[key] = values;
    else if (values.length > 0) out[key] = values[values.length - 1];
  }
  for (const key of arrayKeys) out[key] ??= [];
  return out;
}

/** Returns the uploaded file from a FormData field, or null when the field is empty. */
export function getUploadedFile(formData: FormData, key: string): File | null {
  const value = formData.get(key);
  if (value && typeof value === "object" && "arrayBuffer" in value && (value as File).size > 0) return value as File;
  return null;
}

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
  status: reviewStatusSchema.optional().catch(undefined),
  sport: z.string().max(64).optional().catch(undefined),
  university: z.string().max(64).optional().catch(undefined),
});

export type ListQuery = z.infer<typeof listQuerySchema>;
