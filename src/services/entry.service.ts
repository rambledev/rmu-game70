import "server-only";
import { TEAM_REG } from "@/lib/registration-filters";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { canUniversityModify, isRegistrationOpenFor } from "@/lib/permissions";
import type { UniversityContext } from "@/lib/auth";

const log = createLogger("EntryService");

/** Sports open for registration + how many events this university has entered. */
export async function listSportsForUniversity(universityId: string) {
  log.start("listSportsForUniversity", { universityId });
  const sports = await prisma.sport.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: "asc" },
      include: {
        events: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
          select: {
            id: true, nameTh: true, gender: true, format: true, minAthletes: true, maxAthletes: true, minAge: true, maxAge: true, isOpen: true,
            entries: { where: { universityId, deletedAt: null }, select: { id: true, status: true } },
          },
        },
      },
    });
  const result = sports.map((s) => ({
    id: s.id,
    code: s.code,
    nameTh: s.nameTh,
    isOpen: isRegistrationOpenFor({ sportOpen: s.isOpen }),
    eventCount: s.events.length,
    enteredCount: s.events.filter((e) => e.entries.length > 0).length,
    events: s.events.map((e) => ({
      id: e.id,
      nameTh: e.nameTh,
      gender: e.gender,
      format: e.format,
      minAthletes: e.minAthletes,
      maxAthletes: e.maxAthletes,
      minAge: e.minAge,
      maxAge: e.maxAge,
      isOpen: isRegistrationOpenFor({ sportOpen: s.isOpen, eventOpen: e.isOpen }),
      entryStatus: e.entries[0]?.status ?? null,
    })),
  }));
  log.end("listSportsForUniversity", { count: result.length });
  return { sports: result };
}

/** A sport with its events and this university's entry (if any) for each event. */
export async function getSportForUniversity(universityId: string, sportId: string) {
  log.start("getSportForUniversity", { universityId, sportId });
  const sport = await prisma.sport.findFirst({
      where: { id: sportId, deletedAt: null },
      include: {
        events: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
          include: {
            entries: {
              where: { universityId, deletedAt: null },
              include: { _count: { select: { registrations: { where: TEAM_REG } } } },
            },
          },
        },
      },
    });
  if (!sport) {
    log.end("getSportForUniversity", { found: false });
    return null;
  }
  const result = {
    id: sport.id,
    code: sport.code,
    nameTh: sport.nameTh,
    description: sport.description,
    maxEventsPerAthlete: sport.maxEventsPerAthlete,
    isOpen: isRegistrationOpenFor({ sportOpen: sport.isOpen }),
    events: sport.events.map((e) => {
      const entry = e.entries[0] ?? null;
      const eventOpen = isRegistrationOpenFor({ sportOpen: sport.isOpen, eventOpen: e.isOpen });
      return {
        id: e.id,
        code: e.code,
        nameTh: e.nameTh,
        gender: e.gender,
        format: e.format,
        minAthletes: e.minAthletes,
        maxAthletes: e.maxAthletes,
        minAge: e.minAge,
        maxAge: e.maxAge,
        isOpen: eventOpen,
        entry: entry
          ? { id: entry.id, status: entry.status, reviewNote: entry.reviewNote, athleteCount: entry._count.registrations, submittedAt: entry.submittedAt }
          : null,
        // A university can toggle an event only while open and its entry is still editable.
        locked: !eventOpen || (entry !== null && !canUniversityModify(entry.status)),
      };
    }),
  };
  log.end("getSportForUniversity", { events: result.events.length });
  return result;
}

/**
 * Saves the selected events of one sport (5.4). Creates DRAFT entries for newly
 * selected events and withdraws (soft-deletes) unselected editable entries
 * together with their athlete registrations — all in one transaction.
 */
export async function saveSportSelection(ctx: UniversityContext, sportId: string, selectedEventIds: string[]) {
  log.start("saveSportSelection", { universityId: ctx.universityId, sportId, selectedEventIds });
  const sport = await getSportForUniversity(ctx.universityId, sportId);
  if (!sport) throw new UserFacingError("ไม่พบชนิดกีฬาที่เลือก");
  if (!sport.isOpen) throw new UserFacingError("ชนิดกีฬานี้ปิดรับสมัครแล้ว");

  const selected = new Set(selectedEventIds);
  for (const id of selected) {
    if (!sport.events.some((e) => e.id === id)) throw new UserFacingError("รายการแข่งขันที่เลือกไม่ถูกต้อง");
  }

  const toCreate = sport.events.filter((e) => selected.has(e.id) && !e.entry && !e.locked);
  const toWithdraw = sport.events.filter((e) => !selected.has(e.id) && e.entry && !e.locked);
  const lockedChanges = sport.events.filter((e) => e.locked && Boolean(e.entry) !== selected.has(e.id));
  if (lockedChanges.length > 0) {
    throw new UserFacingError("บางรายการไม่สามารถเปลี่ยนแปลงได้ เนื่องจากปิดรับสมัครหรืออยู่ระหว่าง/ผ่านการตรวจสอบแล้ว");
  }

  await prisma.$transaction(async (tx) => {
    for (const e of toCreate) {
      await tx.universitySportEntry.upsert({
        where: { universityId_sportEventId: { universityId: ctx.universityId, sportEventId: e.id } },
        update: { deletedAt: null, status: "DRAFT", submittedAt: null, reviewedAt: null, reviewNote: null, reviewedById: null },
        create: { universityId: ctx.universityId, sportEventId: e.id, status: "DRAFT" },
      });
    }
    for (const e of toWithdraw) {
      const entryId = e.entry!.id;
      const now = new Date();
      await tx.athleteRegistration.updateMany({ where: { entryId, universityId: ctx.universityId, deletedAt: null }, data: { deletedAt: now } });
      await tx.universitySportEntry.updateMany({ where: { id: entryId, universityId: ctx.universityId }, data: { deletedAt: now } });
    }
    await writeAudit(
      {
        userId: ctx.user.id,
        universityId: ctx.universityId,
        action: "ENTRY_SELECTION_SAVED",
        entityType: "Sport",
        entityId: sportId,
        details: { created: toCreate.map((e) => e.code), withdrawn: toWithdraw.map((e) => e.code) },
      },
      tx,
    );
  });

  const result = { created: toCreate.length, withdrawn: toWithdraw.length };
  log.end("saveSportSelection", result);
  return result;
}

/** All active entries of the university with counts (5.7). */
export async function listEntriesForUniversity(universityId: string) {
  log.start("listEntriesForUniversity", { universityId });
  const entries = await prisma.universitySportEntry.findMany({
    where: { universityId, deletedAt: null },
    include: {
      sportEvent: { include: { sport: true } },
      _count: { select: { registrations: { where: TEAM_REG } } },
    },
    orderBy: [{ sportEvent: { sport: { sortOrder: "asc" } } }, { sportEvent: { sortOrder: "asc" } }],
  });
  log.end("listEntriesForUniversity", { count: entries.length });
  return entries;
}

/** Submits DRAFT / REVISION_REQUIRED entries for review after checking team size. */
export async function submitEntries(ctx: UniversityContext, entryIds: string[]) {
  log.start("submitEntries", { universityId: ctx.universityId, entryIds });

  const entries = await prisma.universitySportEntry.findMany({
    where: { id: { in: entryIds }, universityId: ctx.universityId, deletedAt: null },
    include: { sportEvent: { include: { sport: true } }, _count: { select: { registrations: { where: TEAM_REG } } } },
  });
  if (entries.length !== entryIds.length) throw new UserFacingError("ไม่พบรายการที่เลือกบางรายการ");

  for (const e of entries) {
    const label = `${e.sportEvent.sport.nameTh} - ${e.sportEvent.nameTh}`;
    if (!["DRAFT", "REVISION_REQUIRED"].includes(e.status)) throw new UserFacingError(`${label} ส่งไปแล้วหรืออยู่ระหว่างตรวจสอบ`);
    if (!e.sportEvent.sport.isOpen || !e.sportEvent.isOpen) throw new UserFacingError(`${label} ปิดรับสมัครแล้ว`);
    if (e._count.registrations < e.sportEvent.minAthletes) {
      throw new UserFacingError(`${label} ต้องมีนักกีฬาอย่างน้อย ${e.sportEvent.minAthletes} คน (ปัจจุบัน ${e._count.registrations} คน)`);
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.universitySportEntry.updateMany({
      where: { id: { in: entryIds }, universityId: ctx.universityId },
      data: { status: "SUBMITTED", submittedAt: new Date() },
    });
    await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "ENTRY_SUBMITTED", entityType: "UniversitySportEntry", details: { entryIds } }, tx);
  });
  log.end("submitEntries", { count: entries.length });
  return entries.length;
}
