"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createLogger } from "@/lib/logger";
import { requireAdmin, requireScorer } from "@/lib/auth";
import { fail, fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { uuidSchema } from "@/lib/validations/common";
import { scoreInputSchema } from "@/lib/competition/scoring";
import { saveMatchScore, saveRankingScores, setScorerAssignments } from "@/services/livescore.service";

const log = createLogger("LivescoreActions");

export interface SavedScore {
  status: string;
  periodStartedAt: string | null;
  events: { id: string; type: "GOAL" | "YELLOW_CARD" | "RED_CARD"; side: "HOME" | "AWAY"; minute: number | null; player: string | null }[];
}

async function guarded<T>(name: string, ctx: Record<string, unknown>, fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  log.start(name, ctx);
  try {
    const result = await fn();
    log.end(name, { ok: result.ok });
    return result;
  } catch (error) {
    rethrowIfNextError(error);
    log.error(name, "failed", { error, ...ctx });
    return toActionError(error);
  }
}

/** Called by the scorer console on every change with the full live state. */
export async function saveMatchScoreAction(matchId: string, input: unknown): Promise<ActionResult<SavedScore>> {
  const user = await requireScorer();
  return guarded("saveMatchScoreAction", { matchId }, async () => {
    if (!uuidSchema.safeParse(matchId).success) return fail("ไม่พบคู่การแข่งขัน");
    const parsed = scoreInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error, "ข้อมูลคะแนนไม่ถูกต้อง");
    const r = await saveMatchScore(user, matchId, parsed.data);
    return ok(r.status === "FINISHED" ? "บันทึกผลการแข่งขันเรียบร้อยแล้ว" : "บันทึกคะแนนแล้ว", { status: r.status, periodStartedAt: r.periodStartedAt?.toISOString() ?? null, events: r.events });
  });
}

const rankingStatus = z.enum(["SCHEDULED", "LIVE", "FINISHED"]);

export async function saveRankingAction(stageId: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  const user = await requireScorer();
  return guarded("saveRankingAction", { stageId }, async () => {
    if (!uuidSchema.safeParse(stageId).success) return fail("ไม่พบรอบการแข่งขัน");
    const status = rankingStatus.safeParse(formData.get("status"));
    if (!status.success) return fail("สถานะไม่ถูกต้อง");
    const scores = new Map<string, string>();
    for (const [k, v] of formData.entries()) {
      if (k.startsWith("score:") && typeof v === "string") scores.set(k.slice(6), v.slice(0, 50));
    }
    await saveRankingScores(user, stageId, scores, status.data);
    revalidatePath(`/backend/livescore/stage/${stageId}`);
    return ok("บันทึกผลเรียบร้อยแล้ว");
  });
}

export async function saveScorerAssignmentsAction(userId: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return guarded("saveScorerAssignmentsAction", { userId }, async () => {
    if (!uuidSchema.safeParse(userId).success) return fail("ไม่พบบัญชีผู้ใช้");
    const ids = z.array(uuidSchema).max(500).safeParse(formData.getAll("eventIds"));
    if (!ids.success) return fail("รายการที่เลือกไม่ถูกต้อง");
    await setScorerAssignments(admin, userId, ids.data);
    revalidatePath("/backend/admin/users");
    return ok("บันทึกรายการที่รับผิดชอบเรียบร้อยแล้ว");
  });
}
