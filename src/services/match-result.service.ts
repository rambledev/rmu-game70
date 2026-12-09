import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { deleteUpload, saveUpload } from "@/lib/storage";
import { knockoutRoundName } from "@/lib/competition/bracket";
import { decideWinner, type ScoreDetail } from "@/lib/competition/scoring";
import { GRAPHIC_SIZES, PHOTO_VARIANTS, scoreKey, type GraphicSize, type PhotoVariant, type ResultSide, type ResultSnapshot } from "@/lib/competition/result-snapshot";
import { fullName } from "@/lib/labels";
import { Prisma } from "@/generated/prisma/client";
import type { MatchResultStatus } from "@/generated/prisma/enums";
import type { SessionUser } from "@/lib/auth";

const log = createLogger("MatchResultService");

const MAX_PHOTOS = 10;
const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
const GRAPHIC_MAX_BYTES = 10 * 1024 * 1024;
const EDITABLE: MatchResultStatus[] = ["DRAFT", "REVISION_REQUIRED"];
const BACK_TO_REVISION: MatchResultStatus[] = ["SUBMITTED", "APPROVED", "PUBLISHED"];

type Tx = Prisma.TransactionClient;

// ─────────────── Permissions (always checked here, not only in the UI) ───────────────

export const canEditResults = (u: Pick<SessionUser, "role">) => u.role === "ADMIN" || u.role === "RESULT_EDITOR";
export const canApproveResults = (u: Pick<SessionUser, "role">) => u.role === "ADMIN";

function assertEditor(user: SessionUser) {
  if (!canEditResults(user)) {
    log.warn("assertEditor", "denied", { userId: user.id, role: user.role });
    throw new UserFacingError("ท่านไม่มีสิทธิ์จัดการ Match Result");
  }
}
function assertApprover(user: SessionUser) {
  if (!canApproveResults(user)) {
    log.warn("assertApprover", "denied", { userId: user.id, role: user.role });
    throw new UserFacingError("เฉพาะผู้ดูแลการแข่งขันเท่านั้นที่อนุมัติหรือเผยแพร่ได้");
  }
}

// ─────────────── Snapshot from the official result ───────────────

const SIDE_SELECT = {
  id: true,
  university: { select: { code: true, shortName: true, nameTh: true } },
  registrations: { where: { deletedAt: null, status: "APPROVED" }, orderBy: { createdAt: "asc" }, take: 2, select: { person: { select: { prefix: true, firstName: true, lastName: true } } } },
} satisfies Prisma.UniversitySportEntrySelect;
type SideRow = Prisma.UniversitySportEntryGetPayload<{ select: typeof SIDE_SELECT }>;

const EVENT_SELECT = { select: { nameTh: true, format: true, scoringType: true, sport: { select: { code: true, nameTh: true } } } } as const;

function side(e: SideRow, format: string): ResultSide {
  return {
    entryId: e.id,
    code: e.university.code,
    shortName: e.university.shortName,
    nameTh: e.university.nameTh,
    // Names only for singles/doubles; team events show the university.
    athletes: format === "TEAM" ? [] : e.registrations.map((r) => fullName(r.person)),
  };
}

/** Builds the snapshot of a FINISHED fixture or ranking session; throws when it is not finished. */
export async function buildSnapshot(tx: Tx, target: { matchId?: string | null; stageId?: string | null }): Promise<ResultSnapshot> {
  if (target.matchId) {
    const m = await tx.match.findUnique({
      where: { id: target.matchId },
      include: {
        homeEntry: { select: SIDE_SELECT }, awayEntry: { select: SIDE_SELECT },
        stage: { select: { name: true, kind: true, scheduledAt: true, venue: true } },
        competition: { select: { confirmedAt: true, sportEvent: EVENT_SELECT } },
      },
    });
    if (!m || m.isBye) throw new UserFacingError("ไม่พบคู่การแข่งขัน");
    if (m.status !== "FINISHED") throw new UserFacingError("การแข่งขันยังไม่จบ (ต้องยืนยันจบการแข่งขันก่อน)");
    if (!m.homeEntry || !m.awayEntry) throw new UserFacingError("คู่นี้ไม่มีทีมครบทั้งสองฝ่าย");
    const ev = m.competition.sportEvent;
    const inRound = m.stage.kind === "KNOCKOUT" ? await tx.match.count({ where: { stageId: m.stageId, round: m.round } }) : 0;
    const detail = (m.scoreDetail ?? null) as ScoreDetail | null;
    return {
      v: 1, kind: "MATCH", sportCode: ev.sport.code, sport: ev.sport.nameTh, event: ev.nameTh, eventFormat: ev.format,
      stage: m.stage.name, round: m.stage.kind === "KNOCKOUT" ? knockoutRoundName(inRound) : m.stage.kind === "GROUP" ? `นัดที่ ${m.round}` : null,
      matchNo: m.matchNo, scheduledAt: (m.scheduledAt ?? m.stage.scheduledAt)?.toISOString() ?? null, venue: m.venue ?? m.stage.venue,
      scoringType: ev.scoringType,
      home: side(m.homeEntry, ev.format), away: side(m.awayEntry, ev.format),
      homeScore: m.homeScore ?? 0, awayScore: m.awayScore ?? 0, detail,
      winner: m.winnerEntryId === m.homeEntryId ? "HOME" : m.winnerEntryId === m.awayEntryId ? "AWAY" : decideWinner(m.homeScore ?? 0, m.awayScore ?? 0, detail),
    };
  }
  const st = await tx.competitionStage.findUnique({
    where: { id: target.stageId ?? "" },
    include: {
      participants: { where: { entryId: { not: null } }, orderBy: [{ rank: { sort: "asc", nulls: "last" } }, { seed: "asc" }], select: { rank: true, score: true, entry: { select: { university: { select: { code: true, shortName: true, nameTh: true } } } } } },
      competition: { select: { sportEvent: EVENT_SELECT } },
      _count: { select: { matches: true } },
    },
  });
  if (!st) throw new UserFacingError("ไม่พบรอบการแข่งขัน");
  if (st.status !== "FINISHED" || st._count.matches > 0) throw new UserFacingError("รอบจัดอันดับนี้ยังไม่จบ (ต้องบันทึกสถานะ “จบแล้ว” ก่อน)");
  const ev = st.competition.sportEvent;
  return {
    v: 1, kind: "RANKING", sportCode: ev.sport.code, sport: ev.sport.nameTh, event: ev.nameTh, eventFormat: ev.format,
    stage: st.name, round: null, matchNo: null, scheduledAt: st.scheduledAt?.toISOString() ?? null, venue: st.venue, scoringType: ev.scoringType,
    ranking: st.participants.map((p) => ({ rank: p.rank, score: p.score, code: p.entry!.university.code, shortName: p.entry!.university.shortName, nameTh: p.entry!.university.nameTh })),
  };
}

/** Re-reads the official result and fails if it no longer matches what the graphic shows. */
async function assertConsistent(tx: Tx, r: { id: string; matchId: string | null; stageId: string | null; scoreSnapshot: unknown; scoreChanged: boolean }) {
  if (r.scoreChanged) throw new UserFacingError("ผลการแข่งขันถูกแก้ไขหลังสร้าง Match Result กรุณากด “ดึงคะแนนล่าสุด” และสร้างภาพใหม่");
  let fresh: ResultSnapshot;
  try {
    fresh = await buildSnapshot(tx, r);
  } catch {
    throw new UserFacingError("การแข่งขันนี้ถูกเปิดแก้ไขผลอยู่ ยังไม่สามารถดำเนินการได้");
  }
  if (scoreKey(fresh) !== scoreKey(r.scoreSnapshot as ResultSnapshot)) {
    await tx.matchResult.update({ where: { id: r.id }, data: { scoreChanged: true } });
    throw new UserFacingError("คะแนนใน Match Result ไม่ตรงกับผลการแข่งขันล่าสุด กรุณากด “ดึงคะแนนล่าสุด”");
  }
}

// ─────────────── Called by live scoring when an official result changes ───────────────

/** A finished result was reopened/changed: the related Match Result must be checked again before publishing. */
export async function flagOfficialResultChange(tx: Tx, target: { matchId?: string; stageId?: string }, userId: string, reason: string) {
  const r = await tx.matchResult.findFirst({ where: target.matchId ? { matchId: target.matchId } : { stageId: target.stageId } });
  if (!r || r.status === "ARCHIVED") return;
  const toRevision = BACK_TO_REVISION.includes(r.status);
  await tx.matchResult.update({
    where: { id: r.id },
    data: { scoreChanged: true, ...(toRevision ? { status: "REVISION_REQUIRED", publishedAt: null, reviewNote: `ผลการแข่งขันอย่างเป็นทางการถูกแก้ไข (${reason}) กรุณาตรวจสอบและสร้างภาพใหม่` } : {}) },
  });
  await writeAudit({ userId, action: "MATCH_RESULT_SCORE_CHANGED", entityType: "MatchResult", entityId: r.id, details: { reason, previousStatus: r.status, unpublished: r.status === "PUBLISHED" } }, tx);
  log.info("flagOfficialResultChange", "match result flagged", { resultId: r.id, previousStatus: r.status });
}

// ─────────────── Dashboard ───────────────

export interface ResultFilter {
  tab: "PENDING" | MatchResultStatus;
  sportId?: string;
  eventId?: string;
  universityId?: string;
  date?: string; // yyyy-mm-dd, Bangkok
  round?: string;
}

function dayRange(date: string | undefined) {
  if (!date) return undefined;
  const start = new Date(`${date}T00:00:00+07:00`);
  return { gte: start, lt: new Date(start.getTime() + 86_400_000) };
}

function eventWhere(f: ResultFilter): Prisma.SportEventWhereInput {
  return { deletedAt: null, ...(f.sportId ? { sportId: f.sportId } : {}), ...(f.eventId ? { id: f.eventId } : {}) };
}

function matchWhere(f: ResultFilter): Prisma.MatchWhereInput {
  const day = dayRange(f.date);
  return {
    isBye: false,
    competition: { confirmedAt: { not: null }, sportEvent: eventWhere(f) },
    ...(f.universityId ? { OR: [{ homeEntry: { universityId: f.universityId } }, { awayEntry: { universityId: f.universityId } }] } : {}),
    ...(day ? { scheduledAt: day } : {}),
    ...(f.round ? { stage: { name: { contains: f.round, mode: "insensitive" } } } : {}),
  };
}

function stageWhere(f: ResultFilter): Prisma.CompetitionStageWhereInput {
  const day = dayRange(f.date);
  return {
    matches: { none: {} },
    competition: { confirmedAt: { not: null }, sportEvent: eventWhere(f) },
    ...(f.universityId ? { participants: { some: { entry: { universityId: f.universityId } } } } : {}),
    ...(day ? { scheduledAt: day } : {}),
    ...(f.round ? { name: { contains: f.round, mode: "insensitive" } } : {}),
  };
}

const TEAM = { select: { university: { select: { shortName: true, nameTh: true } } } } as const;
const EVENT_LABEL = { select: { id: true, nameTh: true, sport: { select: { nameTh: true } } } } as const;

export async function getResultDashboard(f: ResultFilter) {
  log.start("getResultDashboard", f);
  const resultWhere = (status?: MatchResultStatus): Prisma.MatchResultWhereInput => ({
    ...(status ? { status } : {}),
    OR: [{ match: matchWhere(f) }, { stage: stageWhere(f) }],
  });
  const pendingMatch: Prisma.MatchWhereInput = { ...matchWhere(f), status: "FINISHED", result: null };
  const pendingStage: Prisma.CompetitionStageWhereInput = { ...stageWhere(f), status: "FINISHED", result: null };

  const [pm, ps, grouped] = await Promise.all([
    prisma.match.count({ where: pendingMatch }),
    prisma.competitionStage.count({ where: pendingStage }),
    prisma.matchResult.groupBy({ by: ["status"], where: resultWhere(), _count: true }),
  ]);
  const counts: Record<string, number> = { PENDING: pm + ps };
  for (const g of grouped) counts[g.status] = g._count;

  let pending: { kind: "MATCH" | "RANKING"; id: string; sport: string; event: string; stage: string; matchNo: number | null; scheduledAt: Date | null; teams: string; finishedAt: Date }[] = [];
  let results: Awaited<ReturnType<typeof listResults>> = [];
  if (f.tab === "PENDING") {
    const [matches, stages] = await Promise.all([
      prisma.match.findMany({
        where: pendingMatch, orderBy: { updatedAt: "desc" }, take: 100,
        select: { id: true, matchNo: true, scheduledAt: true, updatedAt: true, homeEntry: TEAM, awayEntry: TEAM, stage: { select: { name: true } }, competition: { select: { sportEvent: EVENT_LABEL } } },
      }),
      prisma.competitionStage.findMany({
        where: pendingStage, orderBy: { updatedAt: "desc" }, take: 100,
        select: { id: true, name: true, scheduledAt: true, updatedAt: true, _count: { select: { participants: true } }, competition: { select: { sportEvent: EVENT_LABEL } } },
      }),
    ]);
    pending = [
      ...matches.map((m) => ({ kind: "MATCH" as const, id: m.id, sport: m.competition.sportEvent.sport.nameTh, event: m.competition.sportEvent.nameTh, stage: m.stage.name, matchNo: m.matchNo, scheduledAt: m.scheduledAt, teams: `${m.homeEntry?.university.shortName ?? "-"} vs ${m.awayEntry?.university.shortName ?? "-"}`, finishedAt: m.updatedAt })),
      ...stages.map((s) => ({ kind: "RANKING" as const, id: s.id, sport: s.competition.sportEvent.sport.nameTh, event: s.competition.sportEvent.nameTh, stage: s.name, matchNo: null, scheduledAt: s.scheduledAt, teams: `จัดอันดับ ${s._count.participants} ทีม`, finishedAt: s.updatedAt })),
    ].sort((a, b) => b.finishedAt.getTime() - a.finishedAt.getTime());
  } else {
    results = await listResults(resultWhere(f.tab));
  }
  log.end("getResultDashboard", { counts, pending: pending.length, results: results.length });
  return { counts, pending, results };
}

async function listResults(where: Prisma.MatchResultWhereInput) {
  return prisma.matchResult.findMany({
    where, orderBy: { updatedAt: "desc" }, take: 200,
    select: { id: true, status: true, scoreSnapshot: true, scoreChanged: true, updatedAt: true, publishedAt: true, createdBy: { select: { displayName: true } }, _count: { select: { media: { where: { kind: "GRAPHIC" } } } } },
  });
}

// ─────────────── Create / read ───────────────

export async function createMatchResult(user: SessionUser, target: { matchId?: string; stageId?: string }) {
  log.start("createMatchResult", target);
  assertEditor(user);
  const created = await prisma.$transaction(async (tx) => {
    const existing = await tx.matchResult.findFirst({ where: target.matchId ? { matchId: target.matchId } : { stageId: target.stageId } });
    if (existing) throw new UserFacingError("การแข่งขันนี้มี Match Result แล้ว (หนึ่งการแข่งขันมีได้หนึ่งรายการ)");
    const snapshot = await buildSnapshot(tx, target);
    const r = await tx.matchResult.create({
      data: { matchId: target.matchId ?? null, stageId: target.stageId ?? null, scoreSnapshot: snapshot as unknown as Prisma.InputJsonObject, createdById: user.id },
    });
    await writeAudit({ userId: user.id, action: "MATCH_RESULT_CREATED", entityType: "MatchResult", entityId: r.id, details: { ...target, score: scoreKey(snapshot) } }, tx);
    return r;
  }).catch((error: unknown) => {
    // Two editors clicking at once: the unique index wins.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new UserFacingError("การแข่งขันนี้มี Match Result แล้ว (หนึ่งการแข่งขันมีได้หนึ่งรายการ)");
    throw error;
  });
  log.end("createMatchResult", { id: created.id });
  return created;
}

export async function getMatchResult(id: string) {
  log.start("getMatchResult", { id });
  const r = await prisma.matchResult.findUnique({
    where: { id },
    include: {
      media: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      createdBy: { select: { displayName: true } }, approvedBy: { select: { displayName: true } },
      match: { select: { status: true, competition: { select: { sportEventId: true } } } },
      stage: { select: { status: true, competition: { select: { sportEventId: true } } } },
    },
  });
  if (!r) {
    log.end("getMatchResult", { found: false });
    return null;
  }
  const history = await prisma.auditLog.findMany({
    where: { entityType: "MatchResult", entityId: id }, orderBy: { createdAt: "desc" }, take: 50,
    select: { id: true, action: true, details: true, createdAt: true, user: { select: { displayName: true } } },
  });
  log.end("getMatchResult", { status: r.status, media: r.media.length });
  return { ...r, snapshot: r.scoreSnapshot as unknown as ResultSnapshot, history, officialStatus: r.match?.status ?? r.stage?.status ?? null };
}

// ─────────────── Editing (text / photos / graphics) ───────────────

async function loadEditable(tx: Tx, user: SessionUser, id: string) {
  assertEditor(user);
  const r = await tx.matchResult.findUnique({ where: { id } });
  if (!r) throw new UserFacingError("ไม่พบ Match Result");
  if (!EDITABLE.includes(r.status)) throw new UserFacingError("แก้ไขได้เฉพาะฉบับร่างหรือรายการที่ถูกส่งกลับแก้ไข");
  return r;
}

/** Content changed → previously rendered posters no longer match and are removed (regenerate before submit). */
async function dropGraphics(tx: Tx, resultId: string): Promise<string[]> {
  const g = await tx.matchResultMedia.findMany({ where: { resultId, kind: "GRAPHIC" } });
  await tx.matchResultMedia.deleteMany({ where: { resultId, kind: "GRAPHIC" } });
  return g.map((x) => x.storageKey);
}

async function removeFiles(keys: string[]) {
  for (const k of keys) await deleteUpload(k);
}

export async function updateResultText(user: SessionUser, id: string, input: { headline: string | null; caption: string | null }) {
  log.start("updateResultText", { id });
  const keys = await prisma.$transaction(async (tx) => {
    const r = await loadEditable(tx, user, id);
    if (r.headline === input.headline && r.caption === input.caption) return [];
    await tx.matchResult.update({ where: { id }, data: input });
    await writeAudit({ userId: user.id, action: "MATCH_RESULT_TEXT_UPDATED", entityType: "MatchResult", entityId: id, details: { before: { headline: r.headline, caption: r.caption }, after: input } }, tx);
    return dropGraphics(tx, id);
  });
  await removeFiles(keys);
  log.end("updateResultText", { id, graphicsDropped: keys.length });
}

export async function addResultPhoto(user: SessionUser, id: string, file: File, variant: PhotoVariant) {
  log.start("addResultPhoto", { id, variant });
  await loadEditable(prisma, user, id);
  if (!(variant in PHOTO_VARIANTS)) throw new UserFacingError("ประเภทภาพไม่ถูกต้อง");
  const stored = await saveUpload(file, "image", PHOTO_MAX_BYTES);
  try {
    const keys = await prisma.$transaction(async (tx) => {
      await loadEditable(tx, user, id);
      const count = await tx.matchResultMedia.count({ where: { resultId: id, kind: "PHOTO" } });
      if (count >= MAX_PHOTOS) throw new UserFacingError(`อัปโหลดภาพได้ไม่เกิน ${MAX_PHOTOS} ภาพ`);
      const m = await tx.matchResultMedia.create({
        data: { resultId: id, kind: "PHOTO", variant, isPrimary: count === 0, storageKey: stored.storageKey, mimeType: stored.mimeType, sizeBytes: stored.sizeBytes },
      });
      await writeAudit({ userId: user.id, action: "MATCH_RESULT_PHOTO_ADDED", entityType: "MatchResult", entityId: id, details: { mediaId: m.id, variant, primary: m.isPrimary } }, tx);
      return m.isPrimary ? dropGraphics(tx, id) : [];
    });
    await removeFiles(keys);
  } catch (error) {
    await deleteUpload(stored.storageKey); // no orphan file when the row was not saved
    throw error;
  }
  log.end("addResultPhoto", { id });
}

export async function setPrimaryPhoto(user: SessionUser, id: string, mediaId: string) {
  log.start("setPrimaryPhoto", { id, mediaId });
  const keys = await prisma.$transaction(async (tx) => {
    await loadEditable(tx, user, id);
    const m = await tx.matchResultMedia.findFirst({ where: { id: mediaId, resultId: id, kind: "PHOTO" } });
    if (!m) throw new UserFacingError("ไม่พบภาพ");
    if (m.isPrimary) return [];
    await tx.matchResultMedia.updateMany({ where: { resultId: id, kind: "PHOTO" }, data: { isPrimary: false } });
    await tx.matchResultMedia.update({ where: { id: mediaId }, data: { isPrimary: true } });
    await writeAudit({ userId: user.id, action: "MATCH_RESULT_PHOTO_PRIMARY", entityType: "MatchResult", entityId: id, details: { mediaId } }, tx);
    return dropGraphics(tx, id);
  });
  await removeFiles(keys);
  log.end("setPrimaryPhoto", { id });
}

export async function deleteResultPhoto(user: SessionUser, id: string, mediaId: string) {
  log.start("deleteResultPhoto", { id, mediaId });
  const keys = await prisma.$transaction(async (tx) => {
    await loadEditable(tx, user, id);
    const m = await tx.matchResultMedia.findFirst({ where: { id: mediaId, resultId: id, kind: "PHOTO" } });
    if (!m) throw new UserFacingError("ไม่พบภาพ");
    await tx.matchResultMedia.delete({ where: { id: mediaId } });
    let dropped: string[] = [];
    if (m.isPrimary) {
      const next = await tx.matchResultMedia.findFirst({ where: { resultId: id, kind: "PHOTO" }, orderBy: { createdAt: "asc" } });
      if (next) await tx.matchResultMedia.update({ where: { id: next.id }, data: { isPrimary: true } });
      dropped = await dropGraphics(tx, id);
    }
    await writeAudit({ userId: user.id, action: "MATCH_RESULT_PHOTO_DELETED", entityType: "MatchResult", entityId: id, details: { mediaId, variant: m.variant, wasPrimary: m.isPrimary } }, tx);
    return [m.storageKey, ...dropped];
  });
  await removeFiles(keys);
  log.end("deleteResultPhoto", { id });
}

/** Stores one rendered poster. The client must have drawn it from the current snapshot. */
export async function saveResultGraphic(user: SessionUser, id: string, size: GraphicSize, file: File, drawnScoreKey: string) {
  log.start("saveResultGraphic", { id, size });
  if (!GRAPHIC_SIZES.includes(size)) throw new UserFacingError("ขนาดภาพไม่ถูกต้อง");
  const r = await loadEditable(prisma, user, id);
  if (r.scoreChanged || drawnScoreKey !== scoreKey(r.scoreSnapshot as unknown as ResultSnapshot)) {
    throw new UserFacingError("ภาพถูกสร้างจากคะแนนที่ไม่ตรงกับข้อมูลล่าสุด กรุณารีเฟรชหน้าแล้วสร้างภาพใหม่");
  }
  const stored = await saveUpload(file, "image", GRAPHIC_MAX_BYTES);
  try {
    const old = await prisma.$transaction(async (tx) => {
      await loadEditable(tx, user, id);
      const prev = await tx.matchResultMedia.findMany({ where: { resultId: id, kind: "GRAPHIC", variant: size } });
      await tx.matchResultMedia.deleteMany({ where: { resultId: id, kind: "GRAPHIC", variant: size } });
      await tx.matchResultMedia.create({ data: { resultId: id, kind: "GRAPHIC", variant: size, storageKey: stored.storageKey, mimeType: stored.mimeType, sizeBytes: stored.sizeBytes } });
      await writeAudit({ userId: user.id, action: "MATCH_RESULT_GRAPHIC_GENERATED", entityType: "MatchResult", entityId: id, details: { size, replaced: prev.length > 0 } }, tx);
      return prev.map((p) => p.storageKey);
    });
    await removeFiles(old);
  } catch (error) {
    await deleteUpload(stored.storageKey);
    throw error;
  }
  log.end("saveResultGraphic", { id, size });
}

/** After an approved score correction: take the new official result and require new posters. */
export async function refreshResultScore(user: SessionUser, id: string) {
  log.start("refreshResultScore", { id });
  const keys = await prisma.$transaction(async (tx) => {
    const r = await loadEditable(tx, user, id);
    const fresh = await buildSnapshot(tx, r).catch(() => {
      throw new UserFacingError("การแข่งขันนี้ยังถูกเปิดแก้ไขผลอยู่ กรุณารอให้ยืนยันจบการแข่งขันอีกครั้ง");
    });
    const before = scoreKey(r.scoreSnapshot as unknown as ResultSnapshot);
    await tx.matchResult.update({ where: { id }, data: { scoreSnapshot: fresh as unknown as Prisma.InputJsonObject, scoreChanged: false } });
    await writeAudit({ userId: user.id, action: "MATCH_RESULT_SCORE_REFRESHED", entityType: "MatchResult", entityId: id, details: { before, after: scoreKey(fresh) } }, tx);
    return dropGraphics(tx, id);
  });
  await removeFiles(keys);
  log.end("refreshResultScore", { id });
}

// ─────────────── Workflow ───────────────

async function transition(user: SessionUser, id: string, action: string, from: MatchResultStatus[], apply: (tx: Tx, r: Awaited<ReturnType<Tx["matchResult"]["findUniqueOrThrow"]>>) => Promise<Prisma.MatchResultUpdateInput>, details?: Prisma.InputJsonObject) {
  log.start(action, { id });
  await prisma.$transaction(async (tx) => {
    const r = await tx.matchResult.findUnique({ where: { id } });
    if (!r) throw new UserFacingError("ไม่พบ Match Result");
    if (!from.includes(r.status)) throw new UserFacingError("สถานะปัจจุบันไม่สามารถดำเนินการนี้ได้ กรุณารีเฟรชหน้า");
    const data = await apply(tx, r);
    await tx.matchResult.update({ where: { id }, data });
    await writeAudit({ userId: user.id, action, entityType: "MatchResult", entityId: id, details: { from: r.status, to: data.status as string, ...details } }, tx);
  });
  log.end(action, { id });
}

export async function submitMatchResult(user: SessionUser, id: string) {
  assertEditor(user);
  return transition(user, id, "MATCH_RESULT_SUBMITTED", EDITABLE, async (tx, r) => {
    await assertConsistent(tx, r);
    const sizes = await tx.matchResultMedia.findMany({ where: { resultId: id, kind: "GRAPHIC" }, select: { variant: true } });
    const missing = GRAPHIC_SIZES.filter((s) => !sizes.some((x) => x.variant === s));
    if (missing.length) throw new UserFacingError(`กรุณาสร้างภาพ Match Result ให้ครบทุกขนาดก่อนส่งตรวจสอบ (ขาด ${missing.join(", ")})`);
    return { status: "SUBMITTED", reviewNote: null };
  });
}

export async function approveMatchResult(user: SessionUser, id: string) {
  assertApprover(user);
  return transition(user, id, "MATCH_RESULT_APPROVED", ["SUBMITTED"], async (tx, r) => {
    await assertConsistent(tx, r);
    return { status: "APPROVED", approvedBy: { connect: { id: user.id } }, approvedAt: new Date() };
  });
}

export async function requestRevision(user: SessionUser, id: string, note: string) {
  assertApprover(user);
  return transition(user, id, "MATCH_RESULT_REVISION_REQUESTED", BACK_TO_REVISION, async () => ({ status: "REVISION_REQUIRED", reviewNote: note, publishedAt: null }), { note });
}

export async function publishMatchResult(user: SessionUser, id: string) {
  assertApprover(user);
  return transition(user, id, "MATCH_RESULT_PUBLISHED", ["APPROVED"], async (tx, r) => {
    await assertConsistent(tx, r);
    return { status: "PUBLISHED", publishedAt: new Date() };
  });
}

export async function unpublishMatchResult(user: SessionUser, id: string) {
  assertApprover(user);
  return transition(user, id, "MATCH_RESULT_UNPUBLISHED", ["PUBLISHED"], async () => ({ status: "APPROVED", publishedAt: null }));
}

export async function archiveMatchResult(user: SessionUser, id: string) {
  assertApprover(user);
  return transition(user, id, "MATCH_RESULT_ARCHIVED", ["DRAFT", "SUBMITTED", "REVISION_REQUIRED", "APPROVED", "PUBLISHED"], async () => ({ status: "ARCHIVED", publishedAt: null }));
}

/** Archived → back to draft (special case, admin only). */
export async function restoreMatchResult(user: SessionUser, id: string) {
  assertApprover(user);
  return transition(user, id, "MATCH_RESULT_RESTORED", ["ARCHIVED"], async () => ({ status: "DRAFT" }));
}

// ─────────────── Media access ───────────────

/** Media of a published result is public; anything else only for result staff. */
export async function getMediaForViewer(user: Pick<SessionUser, "role"> | null, mediaId: string) {
  const m = await prisma.matchResultMedia.findUnique({ where: { id: mediaId }, include: { result: { select: { status: true } } } });
  if (!m) return null;
  if (m.result.status === "PUBLISHED") return { ...m, public: true };
  return user && canEditResults(user) ? { ...m, public: false } : null;
}

// ─────────────── Public ───────────────

export async function listPublishedResults(f: { sportId?: string; universityId?: string; date?: string; q?: string }) {
  log.start("listPublishedResults", f);
  const filter: ResultFilter = { tab: "PUBLISHED", sportId: f.sportId, universityId: f.universityId, date: f.date };
  const rows = await prisma.matchResult.findMany({
    where: { status: "PUBLISHED", OR: [{ match: matchWhere(filter) }, { stage: stageWhere(filter) }] },
    orderBy: { publishedAt: "desc" },
    take: 60,
    select: { id: true, headline: true, scoreSnapshot: true, publishedAt: true, media: { where: { kind: "GRAPHIC" }, select: { id: true, variant: true } } },
  });
  log.end("listPublishedResults", { count: rows.length });
  return rows.map((r) => ({ ...r, snapshot: r.scoreSnapshot as unknown as ResultSnapshot }));
}

export async function getPublishedResult(id: string) {
  log.start("getPublishedResult", { id });
  const r = await prisma.matchResult.findFirst({
    where: { id, status: "PUBLISHED" },
    select: { id: true, headline: true, caption: true, scoreSnapshot: true, publishedAt: true, media: { orderBy: { createdAt: "asc" }, select: { id: true, kind: true, variant: true, isPrimary: true } } },
  });
  log.end("getPublishedResult", { found: Boolean(r) });
  return r ? { ...r, snapshot: r.scoreSnapshot as unknown as ResultSnapshot } : null;
}
