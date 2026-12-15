import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { randomInt } from "node:crypto";
import { buildKnockout, GROUP_LETTERS, groupQualifierSlots, roundRobinRounds, splitIntoGroups, type PlannedMatch, type Slot } from "@/lib/competition/bracket";
import { COMPETITION_FORMAT_LABEL } from "@/lib/labels";
import { Prisma } from "@/generated/prisma/client";

const DbNull = Prisma.DbNull;
import type { CompetitionFormat } from "@/generated/prisma/enums";
import type { SessionUser } from "@/lib/auth";
import type { AutoScheduleInput, GenerateCompetitionInput, MatchInput, MatchScheduleInput, StageInput } from "@/lib/validations/competition";
import { matchDuration, resolveRules, type MatchRules } from "@/lib/competition/match-rules";

const log = createLogger("CompetitionService");

/** Only entries the admin has approved take part in the schedule. */
const ELIGIBLE_ENTRY = { deletedAt: null, status: "APPROVED" } satisfies Prisma.UniversitySportEntryWhereInput;
const ENTRY_TEAM = { select: { id: true, university: { select: { code: true, shortName: true, nameTh: true } } } } as const;

// ─────────────── Read ───────────────

export async function listCompetitionOverview() {
  log.start("listCompetitionOverview");
  const sports = await prisma.sport.findMany({
    where: { deletedAt: null },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true, code: true, nameTh: true, competitionFormats: true,
      events: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
        select: {
          id: true, nameTh: true, gender: true, format: true,
          _count: { select: { entries: { where: ELIGIBLE_ENTRY } } },
          competition: {
            select: {
              format: true, confirmedAt: true,
              _count: { select: { matches: { where: { isBye: false } }, stages: true } },
              stages: { select: { participants: { select: { entryId: true } } } },
            },
          },
        },
      },
    },
  });
  log.end("listCompetitionOverview", { sports: sports.length });
  return sports;
}

export async function getCompetitionWorkspace(eventId: string) {
  log.start("getCompetitionWorkspace", { eventId });
  const event = await prisma.sportEvent.findFirst({
    where: { id: eventId, deletedAt: null },
    include: {
      sport: { select: { id: true, nameTh: true, competitionFormats: true } },
      entries: { where: ELIGIBLE_ENTRY, ...ENTRY_TEAM, orderBy: { university: { code: "asc" } } },
      competition: {
        include: {
          stages: {
            orderBy: { sortOrder: "asc" },
            include: {
              participants: { orderBy: { seed: "asc" }, include: { entry: ENTRY_TEAM } },
              matches: {
                orderBy: [{ round: "asc" }, { matchNo: "asc" }],
                include: {
                  homeEntry: ENTRY_TEAM, awayEntry: ENTRY_TEAM, winnerEntry: ENTRY_TEAM,
                  homeSlot: { select: { code: true } }, awaySlot: { select: { code: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  log.end("getCompetitionWorkspace", { found: Boolean(event), hasCompetition: Boolean(event?.competition) });
  return event;
}

// ─────────────── Generate / reset ───────────────

const LOCKED_MESSAGE = "โปรแกรมการแข่งขันนี้บันทึกแล้ว กรุณากด “ยกเลิกการบันทึก” ก่อนแก้ไขโครงสร้างหรือผลจับสลาก";

/** Structural changes (draw, stages, fixtures) are blocked once the programme is saved. */
function assertNotConfirmed(c: { confirmedAt: Date | null } | null | undefined) {
  if (c?.confirmedAt) throw new UserFacingError(LOCKED_MESSAGE);
}

/** Same check by id, for functions that start from a stage/match/participant. */
async function assertCompetitionEditable(tx: Prisma.TransactionClient, competitionId: string) {
  assertNotConfirmed(await tx.competition.findUnique({ where: { id: competitionId }, select: { confirmedAt: true } }));
}

/** True once live scoring has recorded anything; schedules with results must not be regenerated. */
async function hasResults(tx: Prisma.TransactionClient, competitionId: string): Promise<boolean> {
  // Sequential: a transaction client must not run queries concurrently.
  const matches = await tx.match.count({ where: { competitionId, isBye: false, status: { in: ["LIVE", "FINISHED"] } } });
  const ranked = await tx.stageParticipant.count({ where: { stage: { competitionId }, rank: { not: null } } });
  return matches + ranked > 0;
}

/** Persists planned matches for a stage (sides reference draw slots by code), then links knockout progression. */
async function insertMatches(tx: Prisma.TransactionClient, competitionId: string, stageId: string, planned: PlannedMatch[], slotIds: Map<string, string>) {
  const idByNo = new Map<number, string>();
  const slotOf = (side: Slot) => (side.slotCode ? (slotIds.get(side.slotCode) ?? null) : null);
  for (const m of planned) {
    const homeSlotId = slotOf(m.home);
    const awaySlotId = slotOf(m.away);
    const row = await tx.match.create({
      data: {
        competitionId, stageId, round: m.round, matchNo: m.matchNo,
        homeSlotId, awaySlotId,
        homeLabel: homeSlotId ? null : m.home.label, awayLabel: awaySlotId ? null : m.away.label,
        isBye: m.isBye,
        status: m.isBye ? "FINISHED" : "SCHEDULED",
      },
      select: { id: true },
    });
    idByNo.set(m.matchNo, row.id);
  }
  for (const m of planned) {
    if (m.next) await tx.match.update({ where: { id: idByNo.get(m.matchNo)! }, data: { nextMatchId: idByNo.get(m.next.matchNo)!, nextSlot: m.next.slot } });
  }
}

const slot = (code: string): Slot => ({ entryId: null, label: code, slotCode: code });

function roundRobinPlan(codes: string[], startNo: number): PlannedMatch[] {
  let no = startNo;
  return roundRobinRounds(codes.length).flatMap((pairs, r) =>
    pairs.map(([a, b]) => ({ matchNo: no++, round: r + 1, isBye: false, winner: null, next: null, home: slot(codes[a]), away: slot(codes[b]) })),
  );
}

/**
 * Builds the whole schedule for an event in the chosen format using draw
 * positions (A1, B2, 5 …) instead of teams; teams are placed later by the draw.
 * Replaces any existing schedule that has no recorded results yet.
 */
export async function generateCompetition(admin: SessionUser, eventId: string, input: GenerateCompetitionInput) {
  log.start("generateCompetition", { eventId, ...input });
  const result = await prisma.$transaction(async (tx) => {
    const event = await tx.sportEvent.findFirst({
      where: { id: eventId, deletedAt: null },
      include: { sport: true, _count: { select: { entries: { where: ELIGIBLE_ENTRY } } }, competition: true },
    });
    if (!event) throw new UserFacingError("ไม่พบรายการแข่งขัน");
    if (!event.sport.competitionFormats.includes(input.format)) {
      throw new UserFacingError(`${event.sport.nameTh} ไม่รองรับรูปแบบ "${COMPETITION_FORMAT_LABEL[input.format]}"`);
    }
    // Seeds survive a regenerate when the new format still supports them.
    let keptSeeds: string[] = [];
    if (event.competition) {
      assertNotConfirmed(event.competition);
      if (await hasResults(tx, event.competition.id)) throw new UserFacingError("ตารางนี้มีการบันทึกผลการแข่งขันแล้ว ไม่สามารถสร้างใหม่ได้");
      keptSeeds = (await tx.competitionSeed.findMany({ where: { competitionId: event.competition.id }, orderBy: { sortOrder: "asc" } })).map((x) => x.entryId);
      await tx.competition.delete({ where: { id: event.competition.id } });
    }

    const n = event._count.entries;
    const need = input.format === "MANUAL" ? 0 : input.format === "RANKING" ? 1 : 2;
    if (n < need) throw new UserFacingError(`มีทีมที่ได้รับอนุมัติ ${n} ทีม ไม่พอสำหรับรูปแบบนี้ (ต้องมีอย่างน้อย ${need} ทีม)`);

    const competition = await tx.competition.create({
      data: {
        sportEventId: eventId, format: input.format,
        groupCount: input.format === "GROUP_KNOCKOUT" ? (input.groupCount ?? null) : null,
        advancePerGroup: input.format === "GROUP_KNOCKOUT" ? (input.advancePerGroup ?? null) : null,
      },
    });
    /** Creates a stage with empty draw positions; returns the stage and code → slot id map. */
    const addStage = async (name: string, kind: "GROUP" | "KNOCKOUT" | "RANKING", sortOrder: number, codes: string[] = []) => {
      const stage = await tx.competitionStage.create({ data: { competitionId: competition.id, name, kind, sortOrder } });
      const slots = codes.length
        ? await tx.stageParticipant.createManyAndReturn({ data: codes.map((code, i) => ({ stageId: stage.id, code, seed: i + 1 })), select: { id: true, code: true } })
        : [];
      return { stage, slotIds: new Map(slots.map((x) => [x.code, x.id])) };
    };
    const numbers = (count: number) => Array.from({ length: count }, (_, i) => String(i + 1));

    let matchCount = 0;
    if (input.format === "ROUND_ROBIN") {
      const codes = numbers(n);
      const { stage, slotIds } = await addStage("พบกันหมด", "GROUP", 1, codes);
      const plan = roundRobinPlan(codes, 1);
      await insertMatches(tx, competition.id, stage.id, plan, slotIds);
      matchCount = plan.length;
    } else if (input.format === "KNOCKOUT") {
      const codes = numbers(n);
      const { stage, slotIds } = await addStage("แพ้คัดออก", "KNOCKOUT", 1, codes);
      const plan = buildKnockout(codes.map(slot));
      await insertMatches(tx, competition.id, stage.id, plan, slotIds);
      matchCount = plan.filter((m) => !m.isBye).length;
    } else if (input.format === "GROUP_KNOCKOUT") {
      const g = input.groupCount ?? 0;
      const adv = input.advancePerGroup ?? 0;
      if (g < 2 || g > Math.floor(n / 2)) throw new UserFacingError(`จำนวนสายต้องอยู่ระหว่าง 2-${Math.floor(n / 2)} สาย (มี ${n} ทีม)`);
      const sizes = splitIntoGroups(numbers(n), g).map((x) => x.length);
      const smallest = Math.min(...sizes);
      if (adv < 1 || adv >= smallest) throw new UserFacingError(`จำนวนทีมที่เข้ารอบต่อสายต้องอยู่ระหว่าง 1-${smallest - 1} ทีม`);
      let no = 1;
      for (const [i, size] of sizes.entries()) {
        const letter = GROUP_LETTERS[i];
        const codes = numbers(size).map((k) => `${letter}${k}`);
        const { stage, slotIds } = await addStage(`สาย ${letter}`, "GROUP", i + 1, codes);
        const plan = roundRobinPlan(codes, no);
        await insertMatches(tx, competition.id, stage.id, plan, slotIds);
        no += plan.length;
        matchCount += plan.length;
      }
      // Qualifiers "A1" = 1st of group A; same-group pairs avoided in the first knockout round.
      const { stage: ko } = await addStage("รอบแพ้คัดออก", "KNOCKOUT", g + 1);
      const plan = buildKnockout(groupQualifierSlots(g, adv), no);
      await insertMatches(tx, competition.id, ko.id, plan, new Map());
      matchCount += plan.filter((m) => !m.isBye).length;
    } else if (input.format === "RANKING") {
      await addStage("รอบแข่งขัน / ประกวด", "RANKING", 1, numbers(n));
    }

    const stillEligible = new Set((await tx.universitySportEntry.findMany({ where: { id: { in: keptSeeds }, sportEventId: eventId, ...ELIGIBLE_ENTRY }, select: { id: true } })).map((x) => x.id));
    const seedIds = keptSeeds.filter((id) => stillEligible.has(id)).slice(0, maxSeedsFor(input.format, input.groupCount ?? null, n));
    if (seedIds.length) await tx.competitionSeed.createMany({ data: seedIds.map((entryId, i) => ({ competitionId: competition.id, entryId, sortOrder: i + 1 })) });

    await writeAudit(
      { userId: admin.id, action: "COMPETITION_GENERATED", entityType: "Competition", entityId: competition.id, details: { eventId, format: input.format, teams: n, matches: matchCount } },
      tx,
    );
    return { competitionId: competition.id, teams: n, matches: matchCount };
  });
  log.end("generateCompetition", result);
  return result;
}

// ─────────────── Draw (จับสลาก) ───────────────

/**
 * Copies each slot's drawn team onto the fixtures that reference it
 * (bye winners included), so live scoring can work with entries directly.
 */
async function syncSlotEntries(tx: Prisma.TransactionClient, competitionId: string) {
  const matches = await tx.match.findMany({
    where: { competitionId, OR: [{ homeSlotId: { not: null } }, { awaySlotId: { not: null } }] },
    select: { id: true, isBye: true, homeSlot: { select: { entryId: true } }, awaySlot: { select: { entryId: true } } },
  });
  for (const m of matches) {
    const home = m.homeSlot?.entryId ?? null;
    const away = m.awaySlot?.entryId ?? null;
    await tx.match.update({
      where: { id: m.id },
      data: { homeEntryId: home, awayEntryId: away, ...(m.isBye ? { winnerEntryId: home ?? away } : {}) },
    });
  }
}

/** Draw order: position 1 of every group, then position 2 … (A1, B1, C1, A2, B2 …). */
const DRAW_ORDER = [{ seed: "asc" as const }, { stage: { sortOrder: "asc" as const } }];

const SEEDABLE_FORMATS = ["GROUP_KNOCKOUT", "KNOCKOUT"] as const;

/** How many seeds a format allows: one per group, or up to half the bracket. */
function maxSeedsFor(format: CompetitionFormat, groupCount: number | null, teams: number): number {
  if (format === "GROUP_KNOCKOUT") return groupCount ?? 0;
  if (format === "KNOCKOUT") return Math.floor(teams / 2);
  return 0;
}

/**
 * Positions reserved for seeds: position 1 of every group (seeds land in different
 * groups), or bracket seeds 1..k (seeds meet as late as possible).
 */
async function seedPositions(tx: Prisma.TransactionClient, c: { id: string; format: CompetitionFormat }, seedCount: number) {
  if (seedCount === 0) return [];
  const where: Prisma.StageParticipantWhereInput =
    c.format === "GROUP_KNOCKOUT"
      ? { stage: { competitionId: c.id, kind: "GROUP" }, seed: 1 }
      : c.format === "KNOCKOUT"
        ? { stage: { competitionId: c.id, kind: "KNOCKOUT" }, seed: { lte: seedCount } }
        : { id: "00000000-0000-0000-0000-000000000000" };
  return tx.stageParticipant.findMany({ where, orderBy: [{ stage: { sortOrder: "asc" } }, { seed: "asc" }], include: { stage: { select: { name: true } } } });
}

export async function getDrawState(eventId: string) {
  log.start("getDrawState", { eventId });
  const event = await prisma.sportEvent.findFirst({
    where: { id: eventId, deletedAt: null },
    include: {
      sport: { select: { nameTh: true } },
      entries: { where: ELIGIBLE_ENTRY, ...ENTRY_TEAM, orderBy: { university: { code: "asc" } } },
      competition: {
        include: {
          seeds: { orderBy: { sortOrder: "asc" }, select: { entryId: true } },
          stages: {
            where: { participants: { some: {} } },
            orderBy: { sortOrder: "asc" },
            select: { id: true, name: true, kind: true, participants: { orderBy: { seed: "asc" }, select: { id: true, code: true, seed: true, entryId: true, entry: ENTRY_TEAM } } },
          },
        },
      },
    },
  });
  if (!event) {
    log.end("getDrawState", { found: false });
    return null;
  }
  const c = event.competition;
  const slots = c?.stages.flatMap((s) => s.participants) ?? [];
  const placed = new Set(slots.map((x) => x.entryId).filter(Boolean));
  const remaining = event.entries.filter((e) => !placed.has(e.id));
  const seedIds = c?.seeds.map((x) => x.entryId) ?? [];
  // Seeds are drawn first, in the order they were chosen.
  const nextSeed = seedIds.map((id) => event.entries.find((e) => e.id === id)).find((e) => e && !placed.has(e.id)) ?? null;
  const openSeedPositions = c && nextSeed ? (await seedPositions(prisma, c, seedIds.length)).filter((p) => !p.entryId).map((p) => p.code) : [];
  const result = {
    event,
    stages: c?.stages ?? [],
    remaining,
    open: slots.filter((x) => !x.entryId).length,
    seedIds,
    nextSeed,
    openSeedPositions,
    maxSeeds: c ? maxSeedsFor(c.format, c.groupCount, slots.length) : 0,
    canEditSeeds: Boolean(c && !c.confirmedAt && placed.size === 0 && (SEEDABLE_FORMATS as readonly string[]).includes(c.format)),
  };
  log.end("getDrawState", { slots: slots.length, remaining: remaining.length, seeds: seedIds.length, nextSeed: nextSeed?.id ?? null });
  return result;
}

/** Chooses the seeded teams (before any draw). Order = order of the list. */
export async function setSeeds(admin: SessionUser, eventId: string, entryIds: string[]) {
  log.start("setSeeds", { eventId, count: entryIds.length });
  await prisma.$transaction(async (tx) => {
    const c = await tx.competition.findUnique({ where: { sportEventId: eventId } });
    if (!c) throw new UserFacingError("ยังไม่มีตารางการแข่งขัน");
    assertNotConfirmed(c);
    if (!(SEEDABLE_FORMATS as readonly string[]).includes(c.format)) throw new UserFacingError("ทีมวางใช้ได้กับรูปแบบแบ่งสาย + แพ้คัดออก และแพ้คัดออกเท่านั้น");
    const drawn = await tx.stageParticipant.count({ where: { stage: { competitionId: c.id }, entryId: { not: null } } });
    if (drawn > 0) throw new UserFacingError("เริ่มจับสลากแล้ว กรุณาล้างผลจับสลากก่อนเปลี่ยนทีมวาง");
    const slots = await tx.stageParticipant.count({ where: { stage: { competitionId: c.id } } });
    const max = maxSeedsFor(c.format, c.groupCount, slots);
    const ids = [...new Set(entryIds)];
    if (ids.length > max) throw new UserFacingError(`เลือกทีมวางได้ไม่เกิน ${max} ทีม`);
    await assertEntriesBelong(tx, eventId, ids);
    await tx.competitionSeed.deleteMany({ where: { competitionId: c.id } });
    if (ids.length) await tx.competitionSeed.createMany({ data: ids.map((entryId, i) => ({ competitionId: c.id, entryId, sortOrder: i + 1 })) });
    await writeAudit({ userId: admin.id, action: "SEEDS_UPDATED", entityType: "Competition", entityId: c.id, details: { eventId, entryIds: ids } }, tx);
  });
  log.end("setSeeds", { eventId });
}

export interface DrawResult {
  /** "seed": a seeded team was given a random position · "team": a random team was given the next position */
  mode: "seed" | "team";
  slotCode: string;
  stageName: string;
  entryId: string;
  teamName: string;
  /** What the wheel lands on: the position code (seed mode) or the team id (team mode) */
  targetId: string;
  remaining: number;
  /** When only one choice was left, it is placed automatically (no extra spin). */
  autoFilled: { slotCode: string; stageName: string; entryId: string; teamName: string } | null;
}

/**
 * One draw step (server-side randomness, audited):
 *  1. while seeds remain unplaced → the next seed gets a random free seed position;
 *  2. afterwards → the next open position gets a random remaining team.
 */
export async function drawNext(admin: SessionUser, eventId: string): Promise<DrawResult> {
  log.start("drawNext", { eventId });
  const result = await prisma.$transaction(async (tx) => {
    const c = await tx.competition.findUnique({ where: { sportEventId: eventId } });
    if (!c) throw new UserFacingError("ยังไม่มีตารางการแข่งขัน กรุณาสร้างตารางก่อนจับสลาก");
    assertNotConfirmed(c);
    const open = await tx.stageParticipant.findMany({ where: { stage: { competitionId: c.id }, entryId: null }, orderBy: DRAW_ORDER, include: { stage: { select: { name: true } } } });
    if (open.length === 0) throw new UserFacingError("จับสลากครบทุกตำแหน่งแล้ว");
    const taken = new Set((await tx.stageParticipant.findMany({ where: { stage: { competitionId: c.id }, entryId: { not: null } }, select: { entryId: true } })).map((t) => t.entryId!));
    const now = new Date();

    // ── Phase 1: seeds pick a position ──
    const seeds = await tx.competitionSeed.findMany({ where: { competitionId: c.id }, orderBy: { sortOrder: "asc" }, include: { entry: { include: { university: { select: { shortName: true } } } } } });
    const pendingSeeds = seeds.filter((x) => !taken.has(x.entryId));
    if (pendingSeeds.length > 0) {
      const positions = (await seedPositions(tx, c, seeds.length)).filter((p) => !p.entryId);
      if (positions.length === 0) throw new UserFacingError("ไม่มีตำแหน่งว่างสำหรับทีมวาง กรุณาล้างผลจับสลากแล้วเริ่มใหม่");
      const seed = pendingSeeds[0];
      const pos = positions[randomInt(positions.length)];
      await tx.stageParticipant.update({ where: { id: pos.id }, data: { entryId: seed.entryId, drawnAt: now } });
      await writeAudit({ userId: admin.id, action: "DRAW_SEED", entityType: "Competition", entityId: c.id, details: { eventId, seed: seed.entryId, slot: pos.code, choices: positions.length } }, tx);
      let autoFilled: DrawResult["autoFilled"] = null;
      if (pendingSeeds.length === 2 && positions.length === 2) {
        const lastSeed = pendingSeeds[1];
        const lastPos = positions.find((p) => p.id !== pos.id)!;
        await tx.stageParticipant.update({ where: { id: lastPos.id }, data: { entryId: lastSeed.entryId, drawnAt: now } });
        await writeAudit({ userId: admin.id, action: "DRAW_SEED_AUTO", entityType: "Competition", entityId: c.id, details: { eventId, seed: lastSeed.entryId, slot: lastPos.code, reason: "last seed position" } }, tx);
        autoFilled = { slotCode: lastPos.code, stageName: lastPos.stage.name, entryId: lastSeed.entryId, teamName: lastSeed.entry.university.shortName };
      }
      await syncSlotEntries(tx, c.id);
      return {
        mode: "seed" as const, slotCode: pos.code, stageName: pos.stage.name, entryId: seed.entryId, teamName: seed.entry.university.shortName,
        targetId: pos.code, remaining: open.length - 1 - (autoFilled ? 1 : 0), autoFilled,
      };
    }

    // ── Phase 2: next position gets a random team ──
    const pool = await tx.universitySportEntry.findMany({
      where: { sportEventId: eventId, ...ELIGIBLE_ENTRY, id: { notIn: [...taken] } },
      include: { university: { select: { shortName: true } } },
    });
    if (pool.length === 0) throw new UserFacingError("ไม่มีทีมเหลือให้จับสลาก (จำนวนทีมที่อนุมัติน้อยกว่าตำแหน่ง)");
    const pick = pool[randomInt(pool.length)];
    const target = open[0];
    await tx.stageParticipant.update({ where: { id: target.id }, data: { entryId: pick.id, drawnAt: now } });
    await writeAudit({ userId: admin.id, action: "DRAW_SLOT", entityType: "Competition", entityId: c.id, details: { eventId, slot: target.code, entryId: pick.id, pool: pool.length } }, tx);

    // Last team + last position: no choice left, so place it straight away.
    let autoFilled: DrawResult["autoFilled"] = null;
    if (open.length === 2 && pool.length === 2) {
      const lastTeam = pool.find((p) => p.id !== pick.id)!;
      const lastSlot = open[1];
      await tx.stageParticipant.update({ where: { id: lastSlot.id }, data: { entryId: lastTeam.id, drawnAt: now } });
      await writeAudit({ userId: admin.id, action: "DRAW_SLOT_AUTO", entityType: "Competition", entityId: c.id, details: { eventId, slot: lastSlot.code, entryId: lastTeam.id, reason: "last remaining team" } }, tx);
      autoFilled = { slotCode: lastSlot.code, stageName: lastSlot.stage.name, entryId: lastTeam.id, teamName: lastTeam.university.shortName };
    }
    await syncSlotEntries(tx, c.id);
    return {
      mode: "team" as const, slotCode: target.code, stageName: target.stage.name, entryId: pick.id, teamName: pick.university.shortName,
      targetId: pick.id, remaining: open.length - 1 - (autoFilled ? 1 : 0), autoFilled,
    };
  });
  log.end("drawNext", result);
  return result;
}

/** Fills every remaining position at once (random). */
export async function drawAll(admin: SessionUser, eventId: string): Promise<number> {
  log.start("drawAll", { eventId });
  let count = 0;
  for (;;) {
    const c = await prisma.stageParticipant.count({ where: { stage: { competition: { sportEventId: eventId } }, entryId: null } });
    if (c === 0) break;
    await drawNext(admin, eventId);
    count++;
  }
  log.end("drawAll", { count });
  return count;
}

export async function resetDraw(admin: SessionUser, eventId: string) {
  log.start("resetDraw", { eventId });
  await prisma.$transaction(async (tx) => {
    const c = await tx.competition.findUnique({ where: { sportEventId: eventId } });
    if (!c) throw new UserFacingError("ยังไม่มีตารางการแข่งขัน");
    assertNotConfirmed(c);
    if (c.format === "MANUAL") throw new UserFacingError("ตารางแบบจัดเองไม่มีการจับสลาก");
    if (await hasResults(tx, c.id)) throw new UserFacingError("ตารางนี้มีการบันทึกผลการแข่งขันแล้ว ไม่สามารถล้างผลจับสลากได้");
    await tx.stageParticipant.updateMany({ where: { stage: { competitionId: c.id } }, data: { entryId: null, drawnAt: null } });
    await syncSlotEntries(tx, c.id);
    await writeAudit({ userId: admin.id, action: "DRAW_RESET", entityType: "Competition", entityId: c.id, details: { eventId } }, tx);
  });
  log.end("resetDraw", { eventId });
}

export async function deleteCompetition(admin: SessionUser, eventId: string) {
  log.start("deleteCompetition", { eventId });
  await prisma.$transaction(async (tx) => {
    const c = await tx.competition.findUnique({ where: { sportEventId: eventId } });
    if (!c) throw new UserFacingError("ยังไม่มีตารางการแข่งขัน");
    assertNotConfirmed(c);
    if (await hasResults(tx, c.id)) throw new UserFacingError("ตารางนี้มีการบันทึกผลการแข่งขันแล้ว ไม่สามารถลบได้");
    await tx.competition.delete({ where: { id: c.id } });
    await writeAudit({ userId: admin.id, action: "COMPETITION_DELETED", entityType: "Competition", entityId: c.id, details: { eventId } }, tx);
  });
  log.end("deleteCompetition", { eventId });
}

// ─────────────── Manual editing (stages / matches) ───────────────

/** Entries chosen for a fixture must be approved entries of the same event. */
async function assertEntriesBelong(tx: Prisma.TransactionClient, eventId: string, entryIds: (string | null)[]) {
  const ids = entryIds.filter((x): x is string => Boolean(x));
  if (ids.length === 0) return;
  const count = await tx.universitySportEntry.count({ where: { id: { in: ids }, sportEventId: eventId, ...ELIGIBLE_ENTRY } });
  if (count !== new Set(ids).size) throw new UserFacingError("ทีมที่เลือกไม่ได้อยู่ในรายการนี้ หรือยังไม่ได้รับอนุมัติ");
}

export async function ensureCompetition(admin: SessionUser, eventId: string) {
  log.start("ensureCompetition", { eventId });
  const event = await prisma.sportEvent.findFirst({ where: { id: eventId, deletedAt: null }, include: { competition: true } });
  if (!event) throw new UserFacingError("ไม่พบรายการแข่งขัน");
  const c = event.competition ?? (await prisma.competition.create({ data: { sportEventId: eventId, format: "MANUAL" } }));
  if (!event.competition) await writeAudit({ userId: admin.id, action: "COMPETITION_CREATED", entityType: "Competition", entityId: c.id, details: { eventId, format: "MANUAL" } });
  log.end("ensureCompetition", { competitionId: c.id });
  return c;
}

export async function createStage(admin: SessionUser, eventId: string, input: StageInput) {
  log.start("createStage", { eventId, name: input.name, kind: input.kind });
  const c = await ensureCompetition(admin, eventId);
  assertNotConfirmed(c);
  const last = await prisma.competitionStage.aggregate({ where: { competitionId: c.id }, _max: { sortOrder: true } });
  const stage = await prisma.competitionStage.create({ data: { competitionId: c.id, ...input, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
  await writeAudit({ userId: admin.id, action: "STAGE_CREATED", entityType: "CompetitionStage", entityId: stage.id, details: { eventId, name: input.name } });
  log.end("createStage", { stageId: stage.id });
  return stage;
}

export async function updateStage(admin: SessionUser, stageId: string, input: StageInput) {
  log.start("updateStage", { stageId });
  await prisma.competitionStage.update({ where: { id: stageId }, data: input });
  await writeAudit({ userId: admin.id, action: "STAGE_UPDATED", entityType: "CompetitionStage", entityId: stageId });
  log.end("updateStage", { stageId });
}

export async function deleteStage(admin: SessionUser, stageId: string) {
  log.start("deleteStage", { stageId });
  await prisma.$transaction(async (tx) => {
    const st = await tx.competitionStage.findUnique({ where: { id: stageId }, select: { competitionId: true } });
    if (!st) throw new UserFacingError("ไม่พบรอบการแข่งขัน");
    await assertCompetitionEditable(tx, st.competitionId);
    const played = await tx.match.count({ where: { stageId, isBye: false, status: { in: ["LIVE", "FINISHED"] } } });
    if (played > 0) throw new UserFacingError("รอบนี้มีการบันทึกผลแล้ว ไม่สามารถลบได้");
    await tx.competitionStage.delete({ where: { id: stageId } });
    await writeAudit({ userId: admin.id, action: "STAGE_DELETED", entityType: "CompetitionStage", entityId: stageId }, tx);
  });
  log.end("deleteStage", { stageId });
}

export async function addStageParticipant(admin: SessionUser, stageId: string, entryId: string) {
  log.start("addStageParticipant", { stageId, entryId });
  await prisma.$transaction(async (tx) => {
    const stage = await tx.competitionStage.findUnique({ where: { id: stageId }, include: { competition: true } });
    if (!stage) throw new UserFacingError("ไม่พบรอบการแข่งขัน");
    assertNotConfirmed(stage.competition);
    await assertEntriesBelong(tx, stage.competition.sportEventId, [entryId]);
    const exists = await tx.stageParticipant.findUnique({ where: { stageId_entryId: { stageId, entryId } } });
    if (exists) throw new UserFacingError("ทีมนี้อยู่ในรอบนี้แล้ว");
    const last = await tx.stageParticipant.aggregate({ where: { stageId }, _max: { seed: true } });
    const seed = (last._max.seed ?? 0) + 1;
    await tx.stageParticipant.create({ data: { stageId, entryId, seed, code: String(seed), drawnAt: new Date() } });
    await writeAudit({ userId: admin.id, action: "STAGE_PARTICIPANT_ADDED", entityType: "CompetitionStage", entityId: stageId, details: { entryId } }, tx);
  });
  log.end("addStageParticipant");
}

export async function removeStageParticipant(admin: SessionUser, participantId: string) {
  log.start("removeStageParticipant", { participantId });
  const p = await prisma.stageParticipant.findUnique({ where: { id: participantId }, include: { stage: { select: { competition: { select: { confirmedAt: true } } } } } });
  if (!p) throw new UserFacingError("ไม่พบทีมในรอบนี้");
  assertNotConfirmed(p.stage.competition);
  if (p.rank !== null) throw new UserFacingError("ทีมนี้มีผลการแข่งขันแล้ว ไม่สามารถนำออกได้");
  await prisma.stageParticipant.delete({ where: { id: participantId } });
  await writeAudit({ userId: admin.id, action: "STAGE_PARTICIPANT_REMOVED", entityType: "CompetitionStage", entityId: p.stageId, details: { entryId: p.entryId } });
  log.end("removeStageParticipant");
}

export async function createMatch(admin: SessionUser, stageId: string, input: MatchInput) {
  log.start("createMatch", { stageId, round: input.round });
  const match = await prisma.$transaction(async (tx) => {
    const stage = await tx.competitionStage.findUnique({ where: { id: stageId }, include: { competition: true } });
    if (!stage) throw new UserFacingError("ไม่พบรอบการแข่งขัน");
    assertNotConfirmed(stage.competition);
    await assertEntriesBelong(tx, stage.competition.sportEventId, [input.homeEntryId, input.awayEntryId]);
    const last = await tx.match.aggregate({ where: { competitionId: stage.competitionId }, _max: { matchNo: true } });
    const m = await tx.match.create({
      data: {
        competitionId: stage.competitionId, stageId, matchNo: (last._max.matchNo ?? 0) + 1, round: input.round,
        homeEntryId: input.homeEntryId, awayEntryId: input.awayEntryId,
        homeLabel: input.homeEntryId ? null : input.homeLabel, awayLabel: input.awayEntryId ? null : input.awayLabel,
        scheduledAt: input.scheduledAt, venue: input.venue, note: input.note,
      },
    });
    await writeAudit({ userId: admin.id, action: "MATCH_CREATED", entityType: "Match", entityId: m.id, details: { stageId } }, tx);
    return m;
  });
  log.end("createMatch", { matchId: match.id });
  return match;
}

export async function updateMatch(admin: SessionUser, matchId: string, input: MatchInput) {
  log.start("updateMatch", { matchId });
  await prisma.$transaction(async (tx) => {
    const m = await tx.match.findUnique({ where: { id: matchId }, include: { competition: true } });
    if (!m) throw new UserFacingError("ไม่พบคู่การแข่งขัน");
    if (m.isBye) throw new UserFacingError("คู่ที่ได้บายไม่ต้องแก้ไข");
    const teamsChanged = m.homeEntryId !== input.homeEntryId || m.awayEntryId !== input.awayEntryId;
    if (teamsChanged && m.status !== "SCHEDULED") throw new UserFacingError("คู่นี้เริ่มแข่งหรือมีผลแล้ว ไม่สามารถเปลี่ยนทีมได้");
    // Date/venue/note stay editable after saving; changing teams does not.
    if (teamsChanged) assertNotConfirmed(m.competition);
    await assertEntriesBelong(tx, m.competition.sportEventId, [input.homeEntryId, input.awayEntryId]);
    await tx.match.update({
      where: { id: matchId },
      data: {
        round: input.round, homeEntryId: input.homeEntryId, awayEntryId: input.awayEntryId,
        homeLabel: input.homeEntryId ? null : input.homeLabel, awayLabel: input.awayEntryId ? null : input.awayLabel,
        // A side set by hand no longer follows its draw position.
        ...(m.homeEntryId !== input.homeEntryId ? { homeSlotId: null } : {}),
        ...(m.awayEntryId !== input.awayEntryId ? { awaySlotId: null } : {}),
        scheduledAt: input.scheduledAt, venue: input.venue, note: input.note,
      },
    });
    await writeAudit({ userId: admin.id, action: "MATCH_UPDATED", entityType: "Match", entityId: matchId, details: { teamsChanged } }, tx);
  });
  log.end("updateMatch", { matchId });
}

export async function deleteMatch(admin: SessionUser, matchId: string) {
  log.start("deleteMatch", { matchId });
  const m = await prisma.match.findUnique({ where: { id: matchId }, include: { competition: { select: { confirmedAt: true } } } });
  if (!m) throw new UserFacingError("ไม่พบคู่การแข่งขัน");
  assertNotConfirmed(m.competition);
  if (!m.isBye && (m.status === "LIVE" || m.status === "FINISHED")) throw new UserFacingError("คู่นี้มีการบันทึกผลแล้ว ไม่สามารถลบได้");
  await prisma.match.delete({ where: { id: matchId } });
  await writeAudit({ userId: admin.id, action: "MATCH_DELETED", entityType: "Match", entityId: matchId, details: { matchNo: m.matchNo } });
  log.end("deleteMatch", { matchId });
}

// ─────────────── Save (confirm) programme ───────────────

/** Saves and locks the programme. Draw-based formats need every position drawn first. */
export async function confirmCompetition(admin: SessionUser, eventId: string) {
  log.start("confirmCompetition", { eventId });
  await prisma.$transaction(async (tx) => {
    const c = await tx.competition.findUnique({ where: { sportEventId: eventId } });
    if (!c) throw new UserFacingError("ยังไม่มีตารางการแข่งขัน");
    if (c.confirmedAt) throw new UserFacingError("โปรแกรมการแข่งขันนี้บันทึกไว้แล้ว");
    if (c.format === "MANUAL") {
      const content = (await tx.match.count({ where: { competitionId: c.id } })) + (await tx.stageParticipant.count({ where: { stage: { competitionId: c.id } } }));
      if (content === 0) throw new UserFacingError("ยังไม่มีรอบหรือคู่การแข่งขัน กรุณาเพิ่มก่อนบันทึก");
    } else {
      const open = await tx.stageParticipant.count({ where: { stage: { competitionId: c.id }, entryId: null } });
      if (open > 0) throw new UserFacingError(`ยังจับสลากไม่ครบ เหลืออีก ${open} ตำแหน่ง`);
    }
    // A programme an admin saves is real (mock scripts flag theirs again afterwards).
    await tx.competition.update({ where: { id: c.id }, data: { confirmedAt: new Date(), isMock: false } });
    await writeAudit({ userId: admin.id, action: "COMPETITION_CONFIRMED", entityType: "Competition", entityId: c.id, details: { eventId } }, tx);
  });
  log.end("confirmCompetition", { eventId });
}

export async function unconfirmCompetition(admin: SessionUser, eventId: string) {
  log.start("unconfirmCompetition", { eventId });
  const c = await prisma.competition.findUnique({ where: { sportEventId: eventId } });
  if (!c?.confirmedAt) throw new UserFacingError("โปรแกรมการแข่งขันนี้ยังไม่ได้บันทึก");
  await prisma.competition.update({ where: { id: c.id }, data: { confirmedAt: null } });
  await writeAudit({ userId: admin.id, action: "COMPETITION_UNCONFIRMED", entityType: "Competition", entityId: c.id, details: { eventId } });
  log.end("unconfirmCompetition", { eventId });
}

/** Saved programmes for the schedule menu, by sport order then event order. */
export async function listConfirmedSchedules() {
  log.start("listConfirmedSchedules");
  const sports = await prisma.sport.findMany({
    where: { deletedAt: null, events: { some: { deletedAt: null, competition: { confirmedAt: { not: null } } } } },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true, nameTh: true,
      events: {
        where: { deletedAt: null, competition: { confirmedAt: { not: null } } },
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
        select: {
          id: true, nameTh: true, gender: true, scoringType: true, matchRules: true, sport: { select: { code: true } },
          competition: {
            select: {
              format: true, confirmedAt: true,
              stages: {
                orderBy: { sortOrder: "asc" },
                select: {
                  id: true, name: true, kind: true, scheduledAt: true, venue: true,
                  participants: { orderBy: { seed: "asc" }, select: { id: true, code: true, entry: ENTRY_TEAM } },
                  matches: {
                    where: { isBye: false },
                    orderBy: [{ round: "asc" }, { matchNo: "asc" }],
                    select: {
                      id: true, round: true, matchNo: true, scheduledAt: true, venue: true, status: true, homeLabel: true, awayLabel: true,
                      homeScore: true, awayScore: true, scoreDetail: true,
                      homeSlot: { select: { code: true } }, awaySlot: { select: { code: true } }, homeEntry: ENTRY_TEAM, awayEntry: ENTRY_TEAM,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  log.end("listConfirmedSchedules", { sports: sports.length, events: sports.reduce((n, s) => n + s.events.length, 0) });
  return sports;
}

export async function updateSportFormats(admin: SessionUser, sportId: string, formats: CompetitionFormat[]) {
  log.start("updateSportFormats", { sportId, formats });
  const sport = await prisma.sport.update({ where: { id: sportId }, data: { competitionFormats: { set: formats } } });
  await writeAudit({ userId: admin.id, action: "SPORT_FORMATS_UPDATED", entityType: "Sport", entityId: sportId, details: { formats } });
  log.end("updateSportFormats", { sportId: sport.id });
}

// ─────────────── Match times & rules ───────────────

/** Date/time and venue of one fixture; allowed after the programme is saved (teams stay locked). */
export async function updateMatchSchedule(admin: SessionUser, matchId: string, input: MatchScheduleInput) {
  log.start("updateMatchSchedule", { matchId });
  const m = await prisma.match.findUnique({ where: { id: matchId } });
  if (!m || m.isBye) throw new UserFacingError("ไม่พบคู่การแข่งขัน");
  await prisma.match.update({ where: { id: matchId }, data: { scheduledAt: input.scheduledAt, venue: input.venue } });
  await writeAudit({ userId: admin.id, action: "MATCH_SCHEDULED", entityType: "Match", entityId: matchId, details: { before: { scheduledAt: m.scheduledAt?.toISOString() ?? null, venue: m.venue }, after: { scheduledAt: input.scheduledAt?.toISOString() ?? null, venue: input.venue } } });
  log.end("updateMatchSchedule", { matchId });
}

export async function getEventRules(eventId: string) {
  const ev = await prisma.sportEvent.findFirst({ where: { id: eventId, deletedAt: null }, select: { scoringType: true, matchRules: true, sport: { select: { code: true } } } });
  return ev ? { scoringType: ev.scoringType, rules: resolveRules(ev.sport.code, ev.matchRules), custom: ev.matchRules !== null } : null;
}

/** Sports with their events and resolved rules, for the winning-rules admin page. */
export async function listRuleBoard(sportId: string | undefined) {
  log.start("listRuleBoard", { sportId });
  const sports = await prisma.sport.findMany({ where: { deletedAt: null, events: { some: { deletedAt: null } } }, orderBy: { sortOrder: "asc" }, select: { id: true, code: true, nameTh: true } });
  const sport = sports.find((s) => s.id === sportId) ?? sports[0];
  const events = sport
    ? (await prisma.sportEvent.findMany({ where: { sportId: sport.id, deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { code: "asc" }], select: { id: true, code: true, nameTh: true, scoringType: true, matchRules: true } }))
        .map(({ matchRules, ...e }) => ({ ...e, rules: resolveRules(sport.code, matchRules), custom: matchRules !== null }))
    : [];
  log.end("listRuleBoard", { sports: sports.length, events: events.length });
  return { sports, sport, events };
}

export async function updateEventRules(admin: SessionUser, eventId: string, rules: MatchRules | null) {
  log.start("updateEventRules", { eventId, reset: rules === null });
  const ev = await prisma.sportEvent.findFirst({ where: { id: eventId, deletedAt: null } });
  if (!ev) throw new UserFacingError("ไม่พบรายการแข่งขัน");
  await prisma.sportEvent.update({ where: { id: eventId }, data: { matchRules: rules ? (rules as unknown as Prisma.InputJsonObject) : DbNull } });
  await writeAudit({ userId: admin.id, action: "EVENT_RULES_UPDATED", entityType: "SportEvent", entityId: eventId, details: { rules: rules as unknown as Prisma.InputJsonObject } });
  log.end("updateEventRules", { eventId });
}

/**
 * Gives fixtures start times in play order (stage, round, match no.): `courts` matches
 * run side by side, each slot = match length from the rules + buffer.
 * Started/finished fixtures keep their time.
 */
export async function autoScheduleEvent(admin: SessionUser, eventId: string, input: AutoScheduleInput) {
  log.start("autoScheduleEvent", { eventId, courts: input.courts });
  const info = await getEventRules(eventId);
  if (!info) throw new UserFacingError("ไม่พบรายการแข่งขัน");
  const slot = matchDuration(info.scoringType, info.rules) + input.bufferMinutes;
  const count = await prisma.$transaction(async (tx) => {
    const matches = await tx.match.findMany({
      where: { competition: { sportEventId: eventId }, isBye: false, status: "SCHEDULED", ...(input.onlyEmpty ? { scheduledAt: null } : {}) },
      orderBy: [{ stage: { sortOrder: "asc" } }, { round: "asc" }, { matchNo: "asc" }],
      select: { id: true },
    });
    if (matches.length === 0) throw new UserFacingError("ไม่มีคู่ที่ต้องกำหนดเวลา");
    for (const [i, m] of matches.entries()) {
      const at = new Date(input.start!.getTime() + Math.floor(i / input.courts) * slot * 60_000);
      const venue = input.venue ? (input.courts > 1 ? `${input.venue} ${(i % input.courts) + 1}` : input.venue) : undefined;
      await tx.match.update({ where: { id: m.id }, data: { scheduledAt: at, ...(venue ? { venue } : {}) } });
    }
    await writeAudit({ userId: admin.id, action: "MATCHES_AUTO_SCHEDULED", entityType: "SportEvent", entityId: eventId, details: { matches: matches.length, slotMinutes: slot, courts: input.courts } }, tx);
    return matches.length;
  });
  log.end("autoScheduleEvent", { eventId, count, slot });
  return { count, slot };
}
