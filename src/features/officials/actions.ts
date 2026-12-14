"use server";

import { revalidatePath } from "next/cache";
import { createLogger } from "@/lib/logger";
import { requireUniversity } from "@/lib/auth";
import { fail, fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { formDataToObject, getUploadedFile, uuidSchema } from "@/lib/validations/common";
import { officialFormSchema, officialUpdateSchema } from "@/lib/validations/person";
import { createOfficial, deleteOfficial, updateOfficial } from "@/services/official.service";
import { storePhoto } from "@/services/document.service";

const log = createLogger("OfficialActions");

function revalidateOfficials(id?: string) {
  revalidatePath("/backend/officials");
  revalidatePath("/backend/dashboard");
  if (id) revalidatePath(`/backend/officials/${id}`);
}

export async function createOfficialAction(_prev: unknown, formData: FormData): Promise<ActionResult<{ redirectTo: string }>> {
  log.start("createOfficialAction");
  const ctx = await requireUniversity();
  const parsed = officialFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    const file = getUploadedFile(formData, "photo");
    const photo = file ? await storePhoto(file) : null;
    const id = await createOfficial(ctx, parsed.data, photo);
    revalidateOfficials(id);
    log.end("createOfficialAction", { id });
    return ok("เพิ่มผู้ควบคุมทีม/ผู้ฝึกสอนเรียบร้อยแล้ว", { redirectTo: `/backend/officials/${id}` });
  } catch (error) {
    rethrowIfNextError(error);
    log.error("createOfficialAction", "failed", { error });
    return toActionError(error);
  }
}

export async function updateOfficialAction(officialId: string, _prev: unknown, formData: FormData): Promise<ActionResult<{ redirectTo: string }>> {
  log.start("updateOfficialAction", { officialId });
  const ctx = await requireUniversity();
  if (!uuidSchema.safeParse(officialId).success) return fail("ไม่พบข้อมูล");
  const parsed = officialUpdateSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    const file = getUploadedFile(formData, "photo");
    const photo = file ? await storePhoto(file) : null;
    await updateOfficial(ctx, officialId, parsed.data, photo);
    revalidateOfficials(officialId);
    log.end("updateOfficialAction", { officialId });
    return ok("บันทึกการแก้ไขเรียบร้อยแล้ว", { redirectTo: `/backend/officials/${officialId}` });
  } catch (error) {
    rethrowIfNextError(error);
    log.error("updateOfficialAction", "failed", { error, officialId });
    return toActionError(error);
  }
}

export async function deleteOfficialAction(officialId: string): Promise<ActionResult<{ redirectTo: string }>> {
  log.start("deleteOfficialAction", { officialId });
  const ctx = await requireUniversity();
  if (!uuidSchema.safeParse(officialId).success) return fail("ไม่พบข้อมูล");
  try {
    await deleteOfficial(ctx, officialId);
    revalidateOfficials();
    log.end("deleteOfficialAction", { officialId });
    return ok("ลบรายชื่อเรียบร้อยแล้ว", { redirectTo: "/backend/officials" });
  } catch (error) {
    rethrowIfNextError(error);
    log.error("deleteOfficialAction", "failed", { error, officialId });
    return toActionError(error);
  }
}
