"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createLogger } from "@/lib/logger";
import { requireUniversity } from "@/lib/auth";
import { fail, fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { formDataToObject, getUploadedFile, uuidSchema } from "@/lib/validations/common";
import { selfRegisterOfficialSchema, selfRegisterSchema } from "@/lib/validations/person";
import { getRequestMeta } from "@/lib/request";
import { consumePublicFormQuota } from "@/lib/rate-limit";
import { storePhoto, storeProof } from "@/services/document.service";
import { decideApplications, decideOfficialApplications, selfRegister, selfRegisterOfficial, updateRegistrationLink } from "@/services/self-registration.service";

const log = createLogger("SelfRegistrationActions");

/** PUBLIC — athlete self-registration through a university link (token bound server-side). */
export async function selfRegisterAction(token: string, _prev: unknown, formData: FormData): Promise<ActionResult<{ universityName: string }>> {
  log.start("selfRegisterAction");
  const { ipAddress } = await getRequestMeta();
  if (!(await consumePublicFormQuota(ipAddress))) return fail("มีการส่งแบบฟอร์มจากเครือข่ายนี้บ่อยเกินไป กรุณารอประมาณ 15 นาทีแล้วลองใหม่");

  // applyAs picks the form variant: athlete (events) or official (sport + position).
  const asOfficial = formData.get("applyAs") === "official";
  const raw = formDataToObject(formData, ["entryIds"]);
  const parsed = asOfficial ? selfRegisterOfficialSchema.safeParse(raw) : selfRegisterSchema.safeParse(raw);
  if (!parsed.success) return fromZodError(parsed.error);
  const proofFile = getUploadedFile(formData, "proof");
  if (!proofFile) return fail("กรุณาแนบไฟล์หลักฐานการเป็นบุคลากร (PDF หรือรูปภาพ)", { proof: ["กรุณาแนบไฟล์หลักฐานการเป็นบุคลากร (PDF หรือรูปภาพ)"] });

  try {
    const proof = await storeProof(proofFile);
    const photoFile = getUploadedFile(formData, "photo");
    const photo = photoFile ? await storePhoto(photoFile) : null;
    const result =
      "entryIds" in parsed.data ? await selfRegister(token, parsed.data, photo, proof) : await selfRegisterOfficial(token, parsed.data, photo, proof);
    log.end("selfRegisterAction", { ok: true, asOfficial });
    return ok("ส่งใบสมัครเรียบร้อยแล้ว", result);
  } catch (error) {
    rethrowIfNextError(error);
    log.error("selfRegisterAction", "failed", { error, ipAddress });
    return toActionError(error);
  }
}

export async function updateRegistrationLinkAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  log.start("updateRegistrationLinkAction");
  const ctx = await requireUniversity();
  const op = z.enum(["open", "close", "regenerate"]).safeParse(formData.get("op"));
  if (!op.success) return fail("คำสั่งไม่ถูกต้อง");
  try {
    await updateRegistrationLink(ctx, op.data);
    revalidatePath("/backend/applications");
    log.end("updateRegistrationLinkAction", { op: op.data });
    return ok(op.data === "close" ? "ปิดลิงก์ลงทะเบียนแล้ว" : op.data === "regenerate" ? "สร้างลิงก์ใหม่แล้ว ลิงก์เดิมใช้งานไม่ได้อีก" : "เปิดลิงก์ลงทะเบียนแล้ว");
  } catch (error) {
    rethrowIfNextError(error);
    log.error("updateRegistrationLinkAction", "failed", { error });
    return toActionError(error);
  }
}

export async function decideApplicationsAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  log.start("decideApplicationsAction");
  const ctx = await requireUniversity();
  const parsed = z
    .object({ ids: z.array(uuidSchema).min(1, "กรุณาเลือกใบสมัคร").max(500), status: z.enum(["accept", "decline"]), kind: z.enum(["athlete", "official"]).default("athlete") })
    .safeParse(formDataToObject(formData, ["ids"]));
  if (!parsed.success) return fromZodError(parsed.error, parsed.error.issues[0]?.message);
  try {
    const { ids, status, kind } = parsed.data;
    const count = kind === "official" ? await decideOfficialApplications(ctx, ids, status) : await decideApplications(ctx, ids, status);
    revalidatePath("/backend/applications");
    revalidatePath("/backend/athletes");
    revalidatePath("/backend/officials");
    revalidatePath("/backend/submissions");
    revalidatePath("/backend/dashboard");
    log.end("decideApplicationsAction", { count, kind });
    return ok(parsed.data.status === "accept" ? `รับเข้าทีมแล้ว ${count} รายการ` : `ไม่รับใบสมัคร ${count} รายการ`);
  } catch (error) {
    rethrowIfNextError(error);
    log.error("decideApplicationsAction", "failed", { error });
    return toActionError(error);
  }
}
