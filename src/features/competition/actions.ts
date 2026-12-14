"use server";

import { revalidatePath } from "next/cache";
import { createLogger } from "@/lib/logger";
import { requireAdmin } from "@/lib/auth";
import { fail, fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { formDataToObject, uuidSchema } from "@/lib/validations/common";
import { autoScheduleSchema, generateCompetitionSchema, matchScheduleSchema, matchSchema, sportFormatsSchema, stageSchema } from "@/lib/validations/competition";
import { matchRulesSchema } from "@/lib/competition/match-rules";
import {
  addStageParticipant, createMatch, createStage, deleteCompetition, deleteMatch, deleteStage, drawAll, drawNext, generateCompetition,
  autoScheduleEvent, removeStageParticipant, resetDraw, updateEventRules, updateMatchSchedule, setSeeds, confirmCompetition, unconfirmCompetition, updateMatch, updateSportFormats, updateStage, type DrawResult,
} from "@/services/admin/competition.service";

const log = createLogger("CompetitionActions");

/** Admin-only mutation wrapper: auth, id check, logging, error mapping and page revalidation. */
async function run(name: string, eventId: string, fn: (admin: Awaited<ReturnType<typeof requireAdmin>>) => Promise<ActionResult>): Promise<ActionResult> {
  const admin = await requireAdmin();
  log.start(name, { eventId });
  if (!uuidSchema.safeParse(eventId).success) return fail("ไม่พบรายการแข่งขัน");
  try {
    const result = await fn(admin);
    revalidatePath(`/backend/admin/competitions/${eventId}`);
    revalidatePath("/backend/admin/competitions");
    log.end(name, { ok: result.ok });
    return result;
  } catch (error) {
    rethrowIfNextError(error);
    log.error(name, "failed", { error, eventId });
    return toActionError(error);
  }
}

const id = (v: unknown) => uuidSchema.safeParse(v);

export async function generateCompetitionAction(eventId: string, _prev: unknown, formData: FormData) {
  return run("generateCompetitionAction", eventId, async (admin) => {
    const parsed = generateCompetitionSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    const r = await generateCompetition(admin, eventId, parsed.data);
    return ok(parsed.data.format === "MANUAL" ? "เปิดโหมดจัดเอง — เพิ่มรอบและคู่แข่งขันได้เลย" : `สร้างตารางการแข่งขันแล้ว (${r.teams} ตำแหน่ง · ${r.matches} คู่) — ขั้นต่อไปคือจับสลาก`);
  });
}

export async function deleteCompetitionAction(eventId: string, _prev: unknown, _formData: FormData) {
  void _formData;
  return run("deleteCompetitionAction", eventId, async (admin) => {
    await deleteCompetition(admin, eventId);
    return ok("ลบตารางการแข่งขันแล้ว");
  });
}

export async function saveStageAction(eventId: string, stageId: string | null, _prev: unknown, formData: FormData) {
  return run("saveStageAction", eventId, async (admin) => {
    if (stageId && !id(stageId).success) return fail("ไม่พบรอบการแข่งขัน");
    const parsed = stageSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    if (stageId) await updateStage(admin, stageId, parsed.data);
    else await createStage(admin, eventId, parsed.data);
    return ok(stageId ? "บันทึกรอบการแข่งขันแล้ว" : "เพิ่มรอบการแข่งขันแล้ว");
  });
}

export async function deleteStageAction(eventId: string, _prev: unknown, formData: FormData) {
  return run("deleteStageAction", eventId, async (admin) => {
    const stage = id(formData.get("id"));
    if (!stage.success) return fail("ไม่พบรอบการแข่งขัน");
    await deleteStage(admin, stage.data);
    return ok("ลบรอบการแข่งขันแล้ว");
  });
}

export async function addParticipantAction(eventId: string, stageId: string, _prev: unknown, formData: FormData) {
  return run("addParticipantAction", eventId, async (admin) => {
    const entry = id(formData.get("entryId"));
    if (!id(stageId).success || !entry.success) return fail("กรุณาเลือกทีม", { entryId: ["กรุณาเลือกทีม"] });
    await addStageParticipant(admin, stageId, entry.data);
    return ok("เพิ่มทีมแล้ว");
  });
}

export async function removeParticipantAction(eventId: string, _prev: unknown, formData: FormData) {
  return run("removeParticipantAction", eventId, async (admin) => {
    const p = id(formData.get("id"));
    if (!p.success) return fail("ไม่พบทีมในรอบนี้");
    await removeStageParticipant(admin, p.data);
    return ok("นำทีมออกแล้ว");
  });
}

export async function saveMatchAction(eventId: string, matchId: string | null, stageId: string | null, _prev: unknown, formData: FormData) {
  return run("saveMatchAction", eventId, async (admin) => {
    const parsed = matchSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    if (matchId) {
      if (!id(matchId).success) return fail("ไม่พบคู่การแข่งขัน");
      await updateMatch(admin, matchId, parsed.data);
      return ok("บันทึกคู่การแข่งขันแล้ว");
    }
    if (!stageId || !id(stageId).success) return fail("ไม่พบรอบการแข่งขัน");
    await createMatch(admin, stageId, parsed.data);
    return ok("เพิ่มคู่การแข่งขันแล้ว");
  });
}

export async function deleteMatchAction(eventId: string, _prev: unknown, formData: FormData) {
  return run("deleteMatchAction", eventId, async (admin) => {
    const m = id(formData.get("id"));
    if (!m.success) return fail("ไม่พบคู่การแข่งขัน");
    await deleteMatch(admin, m.data);
    return ok("ลบคู่การแข่งขันแล้ว");
  });
}

export async function saveSportFormatsAction(sportId: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  log.start("saveSportFormatsAction", { sportId });
  if (!id(sportId).success) return fail("ไม่พบชนิดกีฬา");
  const parsed = sportFormatsSchema.safeParse(formDataToObject(formData, ["formats"]));
  if (!parsed.success) return fromZodError(parsed.error, parsed.error.issues[0]?.message);
  try {
    await updateSportFormats(admin, sportId, parsed.data.formats);
    revalidatePath("/backend/admin/competitions", "layout");
    log.end("saveSportFormatsAction");
    return ok("บันทึกรูปแบบการแข่งขันที่รองรับแล้ว");
  } catch (error) {
    rethrowIfNextError(error);
    log.error("saveSportFormatsAction", "failed", { error, sportId });
    return toActionError(error);
  }
}

// ─────────────── Draw ───────────────

/** Called directly from the wheel (not a form): draws one position and returns the result to animate. */
export async function drawNextAction(eventId: string): Promise<ActionResult<DrawResult>> {
  const admin = await requireAdmin();
  log.start("drawNextAction", { eventId });
  if (!uuidSchema.safeParse(eventId).success) return fail("ไม่พบรายการแข่งขัน");
  try {
    const result = await drawNext(admin, eventId);
    // No revalidatePath here: it would refresh the page mid-spin and reveal the result early.
    // The wheel calls router.refresh() once it stops (all these pages are dynamic).
    log.end("drawNextAction", result);
    return ok(`${result.teamName} → ${result.slotCode}${result.autoFilled ? ` · ${result.autoFilled.teamName} → ${result.autoFilled.slotCode}` : ""}`, result);
  } catch (error) {
    rethrowIfNextError(error);
    log.error("drawNextAction", "failed", { error, eventId });
    return toActionError(error);
  }
}

export async function drawAllAction(eventId: string, _prev: unknown, _formData: FormData) {
  void _formData;
  return run("drawAllAction", eventId, async (admin) => {
    const count = await drawAll(admin, eventId);
    revalidatePath(`/backend/admin/competitions/${eventId}/draw`);
    return ok(`จับสลากตำแหน่งที่เหลือแล้ว ${count} ตำแหน่ง`);
  });
}

export async function resetDrawAction(eventId: string, _prev: unknown, _formData: FormData) {
  void _formData;
  return run("resetDrawAction", eventId, async (admin) => {
    await resetDraw(admin, eventId);
    revalidatePath(`/backend/admin/competitions/${eventId}/draw`);
    return ok("ล้างผลจับสลากแล้ว ทุกตำแหน่งกลับเป็นว่าง");
  });
}

// ─────────────── Save programme ───────────────

export async function confirmCompetitionAction(eventId: string, _prev: unknown, _formData: FormData) {
  void _formData;
  return run("confirmCompetitionAction", eventId, async (admin) => {
    await confirmCompetition(admin, eventId);
    revalidatePath(`/backend/admin/competitions/${eventId}/draw`);
    revalidatePath("/backend/admin/schedule");
    return ok("บันทึกโปรแกรมการแข่งขันแล้ว — ดูได้ที่เมนู “ตารางแข่งขัน”");
  });
}

export async function unconfirmCompetitionAction(eventId: string, _prev: unknown, _formData: FormData) {
  void _formData;
  return run("unconfirmCompetitionAction", eventId, async (admin) => {
    await unconfirmCompetition(admin, eventId);
    revalidatePath(`/backend/admin/competitions/${eventId}/draw`);
    revalidatePath("/backend/admin/schedule");
    return ok("ยกเลิกการบันทึกแล้ว — แก้ไขตารางหรือผลจับสลากได้");
  });
}

export async function saveSeedsAction(eventId: string, _prev: unknown, formData: FormData) {
  return run("saveSeedsAction", eventId, async (admin) => {
    const ids = formData.getAll("seedIds").filter((v): v is string => typeof v === "string");
    if (!ids.every((v) => uuidSchema.safeParse(v).success)) return fail("ข้อมูลทีมไม่ถูกต้อง");
    await setSeeds(admin, eventId, ids);
    revalidatePath(`/backend/admin/competitions/${eventId}/draw`);
    return ok(ids.length ? `บันทึกทีมวาง ${ids.length} ทีมแล้ว` : "ยกเลิกทีมวางทั้งหมดแล้ว");
  });
}

// ─────────────── Match times & rules ───────────────

export async function saveMatchScheduleAction(matchId: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  log.start("saveMatchScheduleAction", { matchId });
  if (!id(matchId).success) return fail("ไม่พบคู่การแข่งขัน");
  try {
    const parsed = matchScheduleSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    await updateMatchSchedule(admin, matchId, parsed.data);
    revalidatePath("/backend/admin/schedule");
    revalidatePath("/backend/admin/competitions", "layout");
    log.end("saveMatchScheduleAction", { matchId });
    return ok("บันทึกเวลาการแข่งขันแล้ว");
  } catch (error) {
    rethrowIfNextError(error);
    log.error("saveMatchScheduleAction", "failed", { error, matchId });
    return toActionError(error);
  }
}

export async function saveEventRulesAction(eventId: string, _prev: unknown, formData: FormData) {
  return run("saveEventRulesAction", eventId, async (admin) => {
    if (formData.get("reset") === "1") {
      await updateEventRules(admin, eventId, null);
      revalidatePath("/backend/admin/schedule");
      revalidatePath("/backend/admin/rules");
      return ok("ใช้กติกาเริ่มต้นของชนิดกีฬาแล้ว");
    }
    const parsed = matchRulesSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    await updateEventRules(admin, eventId, parsed.data);
    revalidatePath("/backend/admin/schedule");
    revalidatePath("/backend/admin/rules");
    return ok("บันทึกกติกาการแข่งขันแล้ว");
  });
}

export async function autoScheduleAction(eventId: string, _prev: unknown, formData: FormData) {
  return run("autoScheduleAction", eventId, async (admin) => {
    const parsed = autoScheduleSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    const r = await autoScheduleEvent(admin, eventId, parsed.data);
    revalidatePath("/backend/admin/schedule");
    return ok(`กำหนดเวลาให้ ${r.count} คู่แล้ว (คู่ละ ${r.slot} นาที)`);
  });
}
