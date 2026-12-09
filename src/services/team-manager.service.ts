import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { canUniversityModify } from "@/lib/permissions";
import { TEAM_REG } from "@/lib/registration-filters";
import type { PersonContext } from "@/lib/auth";
import { validateRegistrationRules } from "@/services/athlete.service";
import { submitEntries } from "@/services/entry.service";

const log = createLogger("TeamManagerService");
/** A registration the university accepted at some point (self-applicants still awaiting selection don't count). */
const REGISTERED = { status: { notIn: ["APPLIED", "REJECTED"] } } satisfies Prisma.AthleteRegistrationWhereInput;

/** Sports this person manages for their university (TEAM_MANAGER role, not rejected). */
async function managedSportIds(ctx: PersonContext): Promise<string[]> {
  const roles = await prisma.teamOfficial.findMany({
    where: { personId: ctx.personId, universityId: ctx.universityId, position: "TEAM_MANAGER", deletedAt: null, status: { not: "REJECTED" } },
    select: { sportId: true },
  });
  return roles.map((r) => r.sportId);
}

/** Entry of the manager's university in one of the sports they manage, or an error. */
async function managedEntry(ctx: PersonContext, entryId: string) {
  const sportIds = await managedSportIds(ctx);
  const entry = await prisma.universitySportEntry.findFirst({
    where: { id: entryId, universityId: ctx.universityId, deletedAt: null, sportEvent: { sportId: { in: sportIds }, deletedAt: null } },
    select: { id: true, status: true, sportEvent: { select: { nameTh: true, sport: { select: { nameTh: true } } } } },
  });
  if (!entry) throw new UserFacingError("ไม่พบรายการแข่งขัน หรือท่านไม่ได้เป็นผู้จัดการทีมของรายการนี้");
  return entry;
}

/** The manager's sports → their university's entries with the current athlete list, plus the athletes they can pick. */
export async function getTeamBoard(ctx: PersonContext) {
  log.start("getTeamBoard", { personId: ctx.personId });
  const sportIds = await managedSportIds(ctx);
  const [sports, candidates] = await Promise.all([
    prisma.sport.findMany({
      where: { id: { in: sportIds }, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true, nameTh: true, isOpen: true,
        events: {
          where: { deletedAt: null, entries: { some: { universityId: ctx.universityId, deletedAt: null } } },
          orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
          select: {
            id: true, nameTh: true, gender: true, minAthletes: true, maxAthletes: true, isOpen: true,
            entries: {
              where: { universityId: ctx.universityId, deletedAt: null },
              select: {
                id: true, status: true, reviewNote: true,
                registrations: { where: TEAM_REG, orderBy: { createdAt: "asc" }, select: { id: true, status: true, person: { select: { id: true, prefix: true, firstName: true, lastName: true } } } },
              },
            },
          },
        },
      },
    }),
    // athletes the university has already taken on (any event), so the manager picks from known people
    prisma.person.findMany({
      where: { universityId: ctx.universityId, deletedAt: null, registrations: { some: REGISTERED } },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      select: { id: true, prefix: true, firstName: true, lastName: true, gender: true, birthDate: true },
    }),
  ]);
  log.end("getTeamBoard", { sports: sports.length, candidates: candidates.length });
  return { sports, candidates };
}

/** Adds one of the university's registered athletes to an entry the manager manages (same rules as the university form). */
export async function addAthleteToEntry(ctx: PersonContext, entryId: string, personId: string) {
  log.start("addAthleteToEntry", { managerId: ctx.personId, entryId, personId });
  const entry = await managedEntry(ctx, entryId);
  await prisma.$transaction(async (tx) => {
    const person = await tx.person.findFirst({ where: { id: personId, universityId: ctx.universityId, deletedAt: null, registrations: { some: REGISTERED } }, select: { id: true, gender: true, birthDate: true } });
    if (!person) throw new UserFacingError("ไม่พบนักกีฬาในมหาวิทยาลัยของท่าน");
    if (!person.birthDate) throw new UserFacingError("นักกีฬาคนนี้ยังไม่มีวันเกิด กรุณาติดต่อตัวแทนมหาวิทยาลัยให้เพิ่มข้อมูล");
    const current = await tx.athleteRegistration.findMany({ where: { personId, deletedAt: null }, select: { entryId: true } });
    if (current.some((r) => r.entryId === entryId)) throw new UserFacingError("นักกีฬาคนนี้อยู่ในรายการนี้แล้ว");
    await validateRegistrationRules(tx, {
      universityId: ctx.universityId, personId, gender: person.gender, birthDate: person.birthDate,
      targetEntryIds: [...current.map((r) => r.entryId), entryId], newEntryIds: [entryId],
    });
    await tx.athleteRegistration.upsert({
      where: { personId_entryId: { personId, entryId } },
      update: { deletedAt: null, status: "SUBMITTED", reviewNote: null, reviewedAt: null, reviewedById: null },
      create: { universityId: ctx.universityId, personId, entryId, status: "SUBMITTED" },
    });
    await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "TEAM_MANAGER_ATHLETE_ADDED", entityType: "UniversitySportEntry", entityId: entryId, details: { personId, event: entry.sportEvent.nameTh } }, tx);
  });
  log.end("addAthleteToEntry", { entryId, personId });
}

/** Takes an athlete off an entry while it can still be changed (the person record stays). */
export async function removeAthleteFromEntry(ctx: PersonContext, registrationId: string) {
  log.start("removeAthleteFromEntry", { managerId: ctx.personId, registrationId });
  const reg = await prisma.athleteRegistration.findFirst({ where: { id: registrationId, universityId: ctx.universityId, deletedAt: null }, select: { id: true, status: true, entryId: true, personId: true } });
  if (!reg) throw new UserFacingError("ไม่พบรายชื่อนักกีฬา");
  await managedEntry(ctx, reg.entryId);
  if (!canUniversityModify(reg.status)) throw new UserFacingError("รายชื่อนี้อยู่ระหว่างหรือผ่านการตรวจสอบแล้ว ไม่สามารถนำออกได้");
  await prisma.athleteRegistration.update({ where: { id: reg.id }, data: { deletedAt: new Date() } });
  await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "TEAM_MANAGER_ATHLETE_REMOVED", entityType: "UniversitySportEntry", entityId: reg.entryId, details: { personId: reg.personId } });
  log.end("removeAthleteFromEntry", { registrationId });
}

/** Sends the entry's athlete list for central review (same checks as the university's submit). */
export async function submitManagedEntry(ctx: PersonContext, entryId: string) {
  log.start("submitManagedEntry", { managerId: ctx.personId, entryId });
  await managedEntry(ctx, entryId);
  await submitEntries({ user: ctx.user, universityId: ctx.universityId }, [entryId]);
  log.end("submitManagedEntry", { entryId });
}
