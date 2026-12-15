import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { decideWinner, normalizeScore, parseRankValue, rankScores, standings, type ScoreInput } from "@/lib/competition/scoring";
import type { SessionUser } from "@/lib/auth";
import { flagOfficialResultChange } from "@/services/match-result.service";
import { isPlaying, matchMinute, resolveRules, type MatchRules } from "@/lib/competition/match-rules";
import { Prisma } from "@/generated/prisma/client";

const log = createLogger("LivescoreService");
export const EVENT_SELECT = { id: true, type: true, side: true, minute: true, player: true } as const;
const TEAM = { select: { id: true, university: { select: { code: true, shortName: true, nameTh: true } } } } as const;

// ─────────────── Assignments (admin) ───────────────

export async function getScorerAssignments(userId: string) {
  log.start("getScorerAssignments", { userId });
  const [user, sports] = await Promise.all([
    prisma.user.findFirst({
      where: { id: userId, deletedAt: null, role: "LIVESCORE" },
      select: { id: true, username: true, displayName: true, livescoreEvents: { select: { sportEventId: true } } },
    }),
    prisma.sport.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: { id: true, nameTh: true, events: { where: { deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { code: "asc" }], select: { id: true, nameTh: true } } },
    }),
  ]);
  log.end("getScorerAssignments", { found: Boolean(user) });
  return user ? { user, eventIds: user.livescoreEvents.map((a) => a.sportEventId), sports } : null;
}

export async function setScorerAssignments(admin: SessionUser, userId: string, eventIds: string[]) {
  log.start("setScorerAssignments", { userId, count: eventIds.length });
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findFirst({ where: { id: userId, deletedAt: null, role: "LIVESCORE" } });
    if (!user) throw new UserFacingError("ไม่พบบัญชีเจ้าหน้าที่บันทึกผล");
    const valid = await tx.sportEvent.findMany({ where: { id: { in: eventIds }, deletedAt: null }, select: { id: true } });
    await tx.livescoreAssignment.deleteMany({ where: { userId } });
    await tx.livescoreAssignment.createMany({ data: valid.map((e) => ({ userId, sportEventId: e.id })) });
    await writeAudit({ userId: admin.id, action: "LIVESCORE_ASSIGNED", entityType: "User", entityId: userId, details: { events: valid.length } }, tx);
  });
  log.end("setScorerAssignments", { userId });
}

// ─────────────── Scorer views ───────────────

/** Admins score every event; LIVESCORE accounts only their assigned ones. */
function scorerEventFilter(user: SessionUser): Prisma.SportEventWhereInput {
  return user.role === "ADMIN" ? {} : { scorers: { some: { userId: user.id } } };
}

async function assertCanScore(tx: Prisma.TransactionClient, user: SessionUser, eventId: string) {
  if (user.role === "ADMIN") return;
  const a = await tx.livescoreAssignment.findUnique({ where: { userId_sportEventId: { userId: user.id, sportEventId: eventId } } });
  if (!a) {
    log.warn("assertCanScore", "scorer not assigned to event", { userId: user.id, eventId });
    throw new UserFacingError("ท่านไม่ได้รับมอบหมายให้บันทึกผลรายการนี้");
  }
}

function assertConfirmed(c: { confirmedAt: Date | null }) {
  if (!c.confirmedAt) throw new UserFacingError("โปรแกรมการแข่งขันนี้ยังไม่ได้บันทึก จึงยังบันทึกผลไม่ได้");
}

/** shortcut: demo scope — only these sports are offered to scorers; remove the filter when the other sports' consoles are ready. */

export async function listScorerEvents(user: SessionUser) {
  log.start("listScorerEvents", { userId: user.id });
  const sports = await prisma.sport.findMany({
    where: { deletedAt: null, events: { some: { deletedAt: null, competition: { confirmedAt: { not: null } }, ...scorerEventFilter(user) } } },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true, code: true, nameTh: true,
      events: {
        // Only events with a confirmed competition programme can be scored.
        where: { deletedAt: null, competition: { confirmedAt: { not: null } }, ...scorerEventFilter(user) },
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
        select: {
          id: true, nameTh: true, scoringType: true,
          competition: {
            select: {
              confirmedAt: true,
              _count: { select: { matches: { where: { isBye: false } } } },
              matches: { where: { isBye: false, status: { in: ["LIVE", "FINISHED"] } }, select: { status: true } },
              stages: { where: { kind: "RANKING" }, select: { status: true } },
            },
          },
        },
      },
    },
  });
  log.end("listScorerEvents", { sports: sports.length });
  return sports;
}

export async function getScorerEvent(user: SessionUser, eventId: string) {
  log.start("getScorerEvent", { eventId });
  const ev = await prisma.sportEvent.findFirst({
    where: { id: eventId, deletedAt: null, ...scorerEventFilter(user) },
    select: {
      id: true, nameTh: true, scoringType: true, sport: { select: { nameTh: true } },
      competition: {
        select: {
          confirmedAt: true,
          stages: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true, name: true, kind: true, status: true,
              _count: { select: { participants: { where: { entryId: { not: null } } } } },
              matches: {
                where: { isBye: false },
                orderBy: [{ round: "asc" }, { matchNo: "asc" }],
                select: {
                  id: true, round: true, matchNo: true, scheduledAt: true, venue: true, status: true, homeScore: true, awayScore: true, homeLabel: true, awayLabel: true,
                  homeSlot: { select: { code: true } }, awaySlot: { select: { code: true } }, homeEntry: TEAM, awayEntry: TEAM,
                },
              },
            },
          },
        },
      },
    },
  });
  log.end("getScorerEvent", { found: Boolean(ev) });
  return ev;
}

export async function getMatchForScoring(user: SessionUser, matchId: string) {
  log.start("getMatchForScoring", { matchId });
  const m = await prisma.match.findFirst({
    where: { id: matchId, isBye: false, competition: { sportEvent: { deletedAt: null, ...scorerEventFilter(user) } } },
    select: {
      id: true, matchNo: true, round: true, status: true, homeScore: true, awayScore: true, scoreDetail: true, scheduledAt: true, venue: true, updatedAt: true, periodStartedAt: true,
      events: { orderBy: [{ minute: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }], select: EVENT_SELECT },
      homeSlot: { select: { code: true } }, awaySlot: { select: { code: true } }, homeEntry: TEAM, awayEntry: TEAM, homeLabel: true, awayLabel: true,
      stage: { select: { name: true, kind: true } },
      competition: { select: { confirmedAt: true, sportEvent: { select: { id: true, nameTh: true, scoringType: true, matchRules: true, sport: { select: { code: true, nameTh: true } } } } } },
    },
  });
  log.end("getMatchForScoring", { found: Boolean(m) });
  return m;
}

export async function getStageForScoring(user: SessionUser, stageId: string) {
  log.start("getStageForScoring", { stageId });
  const st = await prisma.competitionStage.findFirst({
    where: { id: stageId, competition: { sportEvent: { deletedAt: null, ...scorerEventFilter(user) } } },
    select: {
      id: true, name: true, kind: true, status: true, scheduledAt: true, venue: true,
      participants: { where: { entryId: { not: null } }, orderBy: { seed: "asc" }, select: { id: true, code: true, score: true, rank: true, entry: TEAM } },
      competition: { select: { confirmedAt: true, sportEvent: { select: { id: true, nameTh: true, scoringType: true, sport: { select: { nameTh: true } } } } } },
    },
  });
  log.end("getStageForScoring", { found: Boolean(st) });
  return st;
}

// ─────────────── Recording results ───────────────

/**
 * Saves the full live state of a fixture. Finishing decides the winner, moves it
 * into the next knockout fixture and, when a group is complete, fills the
 * knockout places that wait for that group's ranking (A1, B2 …).
 * shortcut: last write wins between two scorers on the same match; add an updatedAt check if that happens in practice.
 */
export async function saveMatchScore(user: SessionUser, matchId: string, input: ScoreInput) {
  log.start("saveMatchScore", { matchId, status: input.status });
  const result = await prisma.$transaction(async (tx) => {
    const m = await tx.match.findUnique({
      where: { id: matchId },
      include: { stage: true, competition: { include: { sportEvent: { select: { id: true, scoringType: true, matchRules: true, sport: { select: { code: true } } } } } } },
    });
    if (!m || m.isBye) throw new UserFacingError("ไม่พบคู่การแข่งขัน");
    await assertCanScore(tx, user, m.competition.sportEventId);
    assertConfirmed(m.competition);
    if (!m.homeEntryId || !m.awayEntryId) throw new UserFacingError("คู่นี้ยังไม่ทราบทีมครบทั้งสองฝ่าย");
    if (m.status === "CANCELLED") throw new UserFacingError("คู่นี้ถูกยกเลิกแล้ว");
    // A confirmed (finished) result is official: only an admin may correct it, and it is audited.
    if (m.status === "FINISHED" && user.role !== "ADMIN") throw new UserFacingError("การแข่งขันนี้ยืนยันจบแล้ว การแก้ไขผลต้องให้ผู้ดูแลระบบเป็นผู้ดำเนินการ");

    const type = m.competition.sportEvent.scoringType;
    if (type === "RANK_LOW" || type === "RANK_HIGH") throw new UserFacingError("รายการนี้บันทึกผลแบบจัดอันดับ");
    if (input.walkover && input.status !== "FINISHED") throw new UserFacingError("การบันทึกชนะบายต้องจบการแข่งขันทันที");
    const rules = resolveRules(m.competition.sportEvent.sport.code, m.competition.sportEvent.matchRules);
    const { homeScore, awayScore, detail } = normalizeScore(type, input, rules.setsToWin, rules.walkoverScore);
    const side = input.status === "FINISHED" ? decideWinner(homeScore, awayScore, detail) : null;
    if (input.status === "FINISHED" && !side && m.stage.kind === "KNOCKOUT") {
      throw new UserFacingError(type === "GOALS" ? "รอบแพ้คัดออกต้องมีผู้ชนะ หากเสมอกรุณาบันทึกผลดวลจุดโทษ" : "รอบแพ้คัดออกต้องมีผู้ชนะ");
    }
    const winnerEntryId = side === "HOME" ? m.homeEntryId : side === "AWAY" ? m.awayEntryId : null;

    // Knockout progression: the next fixture follows this winner while it has not started.
    if (m.nextMatchId && m.nextSlot && winnerEntryId !== m.winnerEntryId) {
      const next = await tx.match.findUniqueOrThrow({ where: { id: m.nextMatchId } });
      if (next.status !== "SCHEDULED") throw new UserFacingError(`คู่ถัดไป (คู่ที่ ${next.matchNo}) เริ่มแข่งแล้ว ไม่สามารถเปลี่ยนผู้ชนะของคู่นี้ได้`);
      await tx.match.update({ where: { id: next.id }, data: m.nextSlot === "HOME" ? { homeEntryId: winnerEntryId } : { awayEntryId: winnerEntryId } });
    }

    // Match clock: a new playing period starts the clock, a break or the final whistle stops it.
    const oldPeriod = (m.scoreDetail as { period?: string } | null)?.period ?? null;
    const newPeriod = detail?.period ?? null;
    const periodStartedAt = input.status === "FINISHED" || !isPlaying(newPeriod, rules) ? null : newPeriod !== oldPeriod || !m.periodStartedAt ? new Date() : m.periodStartedAt;

    // Goals and cards (GOALS sports) are stored with the score change they belong to.
    if (input.event) {
      if (type !== "GOALS") throw new UserFacingError("บันทึกเหตุการณ์ในเกมได้เฉพาะกีฬาประเภทนับประตู");
      const e = input.event;
      if (e.add) {
        const minute = e.add.minute ?? matchMinute(oldPeriod, m.periodStartedAt, rules)?.minute ?? null;
        await tx.matchEvent.create({ data: { matchId, type: e.add.type, side: e.add.side, player: e.add.player || null, minute, createdById: user.id } });
      }
      if (e.removeId) await tx.matchEvent.deleteMany({ where: { id: e.removeId, matchId } });
      if (e.removeLastGoal) {
        const last = await tx.matchEvent.findFirst({ where: { matchId, type: "GOAL", side: e.removeLastGoal }, orderBy: { createdAt: "desc" } });
        if (last) await tx.matchEvent.delete({ where: { id: last.id } });
      }
    }

    await tx.match.update({
      where: { id: matchId },
      data: { status: input.status, homeScore, awayScore, scoreDetail: detail ? (detail as Prisma.InputJsonObject) : Prisma.DbNull, winnerEntryId, periodStartedAt },
    });
    const events = await tx.matchEvent.findMany({ where: { matchId }, orderBy: [{ minute: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }], select: EVENT_SELECT });
    if (m.status === "FINISHED") {
      await writeAudit({ userId: user.id, action: "MATCH_RESULT_CORRECTED", entityType: "Match", entityId: matchId, details: { before: { homeScore: m.homeScore, awayScore: m.awayScore, detail: m.scoreDetail as Prisma.InputJsonValue }, after: { homeScore, awayScore, status: input.status } } }, tx);
      await flagOfficialResultChange(tx, { matchId }, user.id, input.status === "FINISHED" ? "แก้ไขคะแนน" : "เปิดแก้ไขผลการแข่งขัน");
    }
    if (m.stage.kind === "GROUP") await syncGroupQualifiers(tx, m.competitionId, m.stageId, rules);
    if (m.status !== input.status) {
      await writeAudit({ userId: user.id, action: input.status === "FINISHED" ? "MATCH_FINISHED" : m.status === "FINISHED" ? "MATCH_REOPENED" : "MATCH_STARTED", entityType: "Match", entityId: matchId, details: { homeScore, awayScore, walkover: detail?.walkover ?? null, forfeits: detail?.forfeits ?? null } }, tx);
    }
    return { status: input.status, homeScore, awayScore, winnerEntryId, periodStartedAt, events };
  });
  log.end("saveMatchScore", result);
  return result;
}

/** When every fixture of a group is finished, its ranking fills knockout sides labelled "<group><place>"; otherwise they are cleared. */
async function syncGroupQualifiers(tx: Prisma.TransactionClient, competitionId: string, stageId: string, rules: MatchRules) {
  const stage = await tx.competitionStage.findUniqueOrThrow({
    where: { id: stageId },
    select: { participants: { select: { entryId: true, code: true } }, matches: { where: { isBye: false } } },
  });
  const letter = stage.participants[0]?.code.match(/^([A-Z])\d+$/)?.[1];
  if (!letter) return;
  const complete = stage.matches.every((x) => x.status === "FINISHED");
  const table = complete ? standings(stage.participants, stage.matches, rules) : [];
  for (let place = 1; place <= stage.participants.length; place++) {
    const label = `${letter}${place}`;
    const entryId = table[place - 1]?.entryId ?? null;
    // Only fixtures that have not started follow the table.
    await tx.match.updateMany({ where: { competitionId, homeLabel: label, homeSlotId: null, status: "SCHEDULED" }, data: { homeEntryId: entryId } });
    await tx.match.updateMany({ where: { competitionId, awayLabel: label, awaySlotId: null, status: "SCHEDULED" }, data: { awayEntryId: entryId } });
  }
}

/** Saves ranking scores (raw text, e.g. "72" or "1:05.32") and recomputes ranks. */
export async function saveRankingScores(user: SessionUser, stageId: string, scores: Map<string, string>, status: "SCHEDULED" | "LIVE" | "FINISHED") {
  log.start("saveRankingScores", { stageId, count: scores.size, status });
  await prisma.$transaction(async (tx) => {
    const st = await tx.competitionStage.findUnique({
      where: { id: stageId },
      include: { participants: { where: { entryId: { not: null } } }, competition: { include: { sportEvent: { select: { id: true, scoringType: true } } } } },
    });
    if (!st) throw new UserFacingError("ไม่พบรอบการแข่งขัน");
    await assertCanScore(tx, user, st.competition.sportEventId);
    assertConfirmed(st.competition);
    if (st.status === "FINISHED") {
      if (user.role !== "ADMIN") throw new UserFacingError("รอบนี้ยืนยันจบแล้ว การแก้ไขผลต้องให้ผู้ดูแลระบบเป็นผู้ดำเนินการ");
      await writeAudit({ userId: user.id, action: "RANKING_RESULT_CORRECTED", entityType: "CompetitionStage", entityId: stageId, details: { status } }, tx);
      await flagOfficialResultChange(tx, { stageId }, user.id, "แก้ไขผลจัดอันดับ");
    }
    const rows = st.participants.map((p) => {
      const raw = (scores.get(p.id) ?? "").trim();
      if (raw && Number.isNaN(parseRankValue(raw))) throw new UserFacingError(`ผลของ ${p.code} ไม่ถูกต้อง ใช้ตัวเลข เช่น 72, 95.5 หรือเวลา 1:05.32`);
      return { id: p.id, score: raw || null };
    });
    const ranks = rankScores(st.competition.sportEvent.scoringType, rows);
    for (const r of rows) await tx.stageParticipant.update({ where: { id: r.id }, data: { score: r.score, rank: ranks.get(r.id) ?? null } });
    await tx.competitionStage.update({ where: { id: stageId }, data: { status } });
    if (st.status !== status) await writeAudit({ userId: user.id, action: "RANKING_STATUS", entityType: "CompetitionStage", entityId: stageId, details: { status } }, tx);
  });
  log.end("saveRankingScores", { stageId });
}
