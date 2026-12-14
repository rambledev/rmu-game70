"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createLogger } from "@/lib/logger";
import { requireResultStaff } from "@/lib/auth";
import { fail, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { getUploadedFile, uuidSchema } from "@/lib/validations/common";
import { GRAPHIC_SIZES, PHOTO_VARIANTS, type PhotoVariant } from "@/lib/competition/result-snapshot";
import {
  addResultPhoto, approveMatchResult, archiveMatchResult, createMatchResult, deleteResultPhoto, publishMatchResult, refreshResultScore, requestRevision,
  restoreMatchResult, saveResultGraphic, setPrimaryPhoto, submitMatchResult, unpublishMatchResult, updateResultText,
} from "@/services/match-result.service";

const log = createLogger("MatchResultActions");
type Staff = Awaited<ReturnType<typeof requireResultStaff>>;

/** Auth + id check + logging + friendly errors for every Match Result mutation. */
async function run(name: string, id: string, fn: (user: Staff) => Promise<ActionResult>): Promise<ActionResult> {
  const user = await requireResultStaff();
  log.start(name, { id, userId: user.id });
  if (!uuidSchema.safeParse(id).success) return fail("ไม่พบรายการ");
  try {
    const result = await fn(user);
    revalidatePath(`/backend/results/${id}`);
    revalidatePath("/backend/results");
    log.end(name, { ok: result.ok });
    return result;
  } catch (error) {
    rethrowIfNextError(error);
    log.error(name, "failed", { error, id });
    return toActionError(error);
  }
}

/** Creates the Match Result of a finished fixture/ranking session and opens it. */
export async function createMatchResultAction(kind: "MATCH" | "RANKING", targetId: string): Promise<ActionResult> {
  const user = await requireResultStaff();
  log.start("createMatchResultAction", { kind, targetId });
  if (!uuidSchema.safeParse(targetId).success) return fail("ไม่พบการแข่งขัน");
  let id: string;
  try {
    id = (await createMatchResult(user, kind === "MATCH" ? { matchId: targetId } : { stageId: targetId })).id;
  } catch (error) {
    rethrowIfNextError(error);
    log.error("createMatchResultAction", "failed", { error, kind, targetId });
    return toActionError(error);
  }
  revalidatePath("/backend/results");
  log.end("createMatchResultAction", { id });
  redirect(`/backend/results/${id}`);
}

const text = (max: number) => z.string().trim().max(max, `ไม่เกิน ${max} ตัวอักษร`).transform((v) => v || null);

export async function saveResultTextAction(id: string, _prev: unknown, formData: FormData) {
  return run("saveResultTextAction", id, async (user) => {
    const parsed = z.object({ headline: text(120), caption: text(1000) }).safeParse({ headline: formData.get("headline") ?? "", caption: formData.get("caption") ?? "" });
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง");
    await updateResultText(user, id, parsed.data);
    return ok("บันทึกข้อความแล้ว (หากข้อความเปลี่ยน ต้องสร้างภาพใหม่)");
  });
}

export async function uploadResultPhotoAction(id: string, _prev: unknown, formData: FormData) {
  return run("uploadResultPhotoAction", id, async (user) => {
    const file = getUploadedFile(formData, "photo");
    if (!file) return fail("กรุณาเลือกไฟล์ภาพ");
    const variant = String(formData.get("variant") ?? "");
    if (!(variant in PHOTO_VARIANTS)) return fail("กรุณาเลือกประเภทภาพ");
    await addResultPhoto(user, id, file, variant as PhotoVariant);
    return ok("อัปโหลดภาพเรียบร้อยแล้ว");
  });
}

export async function setPrimaryPhotoAction(id: string, mediaId: string) {
  return run("setPrimaryPhotoAction", id, async (user) => {
    if (!uuidSchema.safeParse(mediaId).success) return fail("ไม่พบภาพ");
    await setPrimaryPhoto(user, id, mediaId);
    return ok("ตั้งเป็นภาพหลักแล้ว กรุณาสร้างภาพ Match Result ใหม่");
  });
}

export async function deletePhotoAction(id: string, mediaId: string) {
  return run("deletePhotoAction", id, async (user) => {
    if (!uuidSchema.safeParse(mediaId).success) return fail("ไม่พบภาพ");
    await deleteResultPhoto(user, id, mediaId);
    return ok("ลบภาพแล้ว");
  });
}

/** Receives one poster rendered in the browser (FormData: size, scoreKey, file). */
export async function saveGraphicAction(id: string, formData: FormData) {
  return run("saveGraphicAction", id, async (user) => {
    const size = z.enum(GRAPHIC_SIZES).safeParse(formData.get("size"));
    const file = getUploadedFile(formData, "file");
    if (!size.success || !file) return fail("ข้อมูลภาพไม่ครบ");
    await saveResultGraphic(user, id, size.data, file, String(formData.get("scoreKey") ?? ""));
    return ok("บันทึกภาพแล้ว");
  });
}

export async function refreshScoreAction(id: string) {
  return run("refreshScoreAction", id, async (user) => {
    await refreshResultScore(user, id);
    return ok("ดึงคะแนนล่าสุดแล้ว กรุณาสร้างภาพใหม่");
  });
}

export async function submitResultAction(id: string) {
  return run("submitResultAction", id, async (user) => {
    await submitMatchResult(user, id);
    return ok("ส่งตรวจสอบเรียบร้อยแล้ว");
  });
}

export async function approveResultAction(id: string) {
  return run("approveResultAction", id, async (user) => {
    await approveMatchResult(user, id);
    return ok("อนุมัติเรียบร้อยแล้ว");
  });
}

export async function requestRevisionAction(id: string, _prev: unknown, formData: FormData) {
  return run("requestRevisionAction", id, async (user) => {
    const note = z.string().trim().min(3, "กรุณาระบุเหตุผล").max(1000).safeParse(formData.get("note") ?? "");
    if (!note.success) return fail(note.error.issues[0]?.message ?? "กรุณาระบุเหตุผล", { note: [note.error.issues[0]?.message ?? ""] });
    await requestRevision(user, id, note.data);
    return ok("ส่งกลับแก้ไขแล้ว");
  });
}

export async function publishResultAction(id: string) {
  return run("publishResultAction", id, async (user) => {
    await publishMatchResult(user, id);
    revalidatePath("/backend/live/results");
    return ok("เผยแพร่ผลการแข่งขันแล้ว");
  });
}

export async function unpublishResultAction(id: string) {
  return run("unpublishResultAction", id, async (user) => {
    await unpublishMatchResult(user, id);
    revalidatePath("/backend/live/results");
    return ok("ยกเลิกการเผยแพร่แล้ว");
  });
}

export async function archiveResultAction(id: string) {
  return run("archiveResultAction", id, async (user) => {
    await archiveMatchResult(user, id);
    return ok("เก็บเข้าคลังแล้ว");
  });
}

export async function restoreResultAction(id: string) {
  return run("restoreResultAction", id, async (user) => {
    await restoreMatchResult(user, id);
    return ok("นำกลับเป็นฉบับร่างแล้ว");
  });
}
