"use server";

import { revalidatePath } from "next/cache";
import { createLogger } from "@/lib/logger";
import { requireUniversity } from "@/lib/auth";
import { fail, fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { formDataToObject, getUploadedFile, uuidSchema } from "@/lib/validations/common";
import { athleteFormSchema, athleteUpdateSchema, loginEmailSchema, nationalIdSchema } from "@/lib/validations/person";
import { setPersonEmail } from "@/services/person.service";
import { cancelRegistration, checkNationalIdDuplicate, createAthlete, deleteAthlete, updateAthlete } from "@/services/athlete.service";
import { storePhoto } from "@/services/document.service";
import type { StoredFile } from "@/lib/storage";

const log = createLogger("AthleteActions");

function revalidateAthletes(personId?: string) {
  revalidatePath("/backend/athletes");
  revalidatePath("/backend/submissions");
  revalidatePath("/backend/dashboard");
  if (personId) revalidatePath(`/backend/athletes/${personId}`);
}

export async function createAthleteAction(_prev: unknown, formData: FormData): Promise<ActionResult<{ redirectTo: string }>> {
  log.start("createAthleteAction");
  const ctx = await requireUniversity();
  const parsed = athleteFormSchema.safeParse(formDataToObject(formData, ["entryIds"]));
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    const file = getUploadedFile(formData, "photo");
    const photo: StoredFile | null = file ? await storePhoto(file) : null;
    const personId = await createAthlete(ctx, parsed.data, photo);
    revalidateAthletes(personId);
    log.end("createAthleteAction", { personId });
    return ok("เพิ่มนักกีฬาเรียบร้อยแล้ว", { redirectTo: `/backend/athletes/${personId}` });
  } catch (error) {
    rethrowIfNextError(error);
    log.error("createAthleteAction", "failed", { error, universityId: ctx.universityId });
    return toActionError(error);
  }
}

export async function updateAthleteAction(personId: string, _prev: unknown, formData: FormData): Promise<ActionResult<{ redirectTo: string }>> {
  log.start("updateAthleteAction", { personId });
  const ctx = await requireUniversity();
  if (!uuidSchema.safeParse(personId).success) return fail("ไม่พบข้อมูลนักกีฬา");
  const parsed = athleteUpdateSchema.safeParse(formDataToObject(formData, ["entryIds"]));
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    const file = getUploadedFile(formData, "photo");
    const photo = file ? await storePhoto(file) : null;
    await updateAthlete(ctx, personId, parsed.data, photo);
    revalidateAthletes(personId);
    log.end("updateAthleteAction", { personId });
    return ok("บันทึกการแก้ไขข้อมูลนักกีฬาเรียบร้อยแล้ว", { redirectTo: `/backend/athletes/${personId}` });
  } catch (error) {
    rethrowIfNextError(error);
    log.error("updateAthleteAction", "failed", { error, personId });
    return toActionError(error);
  }
}

export async function cancelRegistrationAction(_prev: unknown, formData: FormData): Promise<ActionResult<{ redirectTo?: string }>> {
  log.start("cancelRegistrationAction");
  const ctx = await requireUniversity();
  const parsed = uuidSchema.safeParse(formData.get("registrationId"));
  if (!parsed.success) return fail("ไม่พบรายการลงทะเบียน");
  try {
    const personDeleted = await cancelRegistration(ctx, parsed.data);
    revalidateAthletes();
    log.end("cancelRegistrationAction", { personDeleted });
    return ok("ยกเลิกการลงทะเบียนรายการนี้แล้ว", personDeleted ? { redirectTo: "/backend/athletes" } : undefined);
  } catch (error) {
    rethrowIfNextError(error);
    log.error("cancelRegistrationAction", "failed", { error });
    return toActionError(error);
  }
}

export async function deleteAthleteAction(personId: string): Promise<ActionResult<{ redirectTo: string }>> {
  log.start("deleteAthleteAction", { personId });
  const ctx = await requireUniversity();
  if (!uuidSchema.safeParse(personId).success) return fail("ไม่พบข้อมูลนักกีฬา");
  try {
    await deleteAthlete(ctx, personId);
    revalidateAthletes();
    log.end("deleteAthleteAction", { personId });
    return ok("ลบนักกีฬาออกจากการลงทะเบียนแล้ว", { redirectTo: "/backend/athletes" });
  } catch (error) {
    rethrowIfNextError(error);
    log.error("deleteAthleteAction", "failed", { error, personId });
    return toActionError(error);
  }
}

/** Live duplicate check for the national ID field (returns only an existence category). */
export async function checkNationalIdAction(nationalId: string, excludePersonId?: string): Promise<{ status: "invalid" | "none" | "own" | "other"; personId: string | null }> {
  log.start("checkNationalIdAction");
  const ctx = await requireUniversity();
  const parsed = nationalIdSchema.safeParse(nationalId);
  if (!parsed.success) return { status: "invalid", personId: null };
  const exclude = excludePersonId && uuidSchema.safeParse(excludePersonId).success ? excludePersonId : undefined;
  const { result, personId } = await checkNationalIdDuplicate(ctx.universityId, parsed.data, exclude);
  log.end("checkNationalIdAction", { result });
  return { status: result, personId };
}

/** Sets the Google sign-in e-mail of an athlete / team official (empty clears it). */
export async function setPersonEmailAction(personId: string, returnPath: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  log.start("setPersonEmailAction", { personId });
  const ctx = await requireUniversity();
  if (!uuidSchema.safeParse(personId).success) return fail("ไม่พบข้อมูลบุคคล");
  const parsed = loginEmailSchema.safeParse(formData.get("email") ?? "");
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "รูปแบบอีเมลไม่ถูกต้อง", { email: [parsed.error.issues[0]?.message ?? "รูปแบบอีเมลไม่ถูกต้อง"] });
  try {
    await setPersonEmail(ctx, personId, parsed.data);
    if (returnPath.startsWith("/backend/athletes/") || returnPath.startsWith("/backend/officials/")) revalidatePath(returnPath);
    log.end("setPersonEmailAction", { personId });
    return ok(parsed.data ? `บันทึกอีเมล ${parsed.data} แล้ว` : "ยกเลิกอีเมลเข้าสู่ระบบแล้ว");
  } catch (error) {
    rethrowIfNextError(error);
    log.error("setPersonEmailAction", "failed", { error, personId });
    return toActionError(error);
  }
}
