import "server-only";
import { TEAM_OFFICIAL, TEAM_REG } from "@/lib/registration-filters";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { hashNationalId } from "@/lib/crypto";
import { normalizeNationalId } from "@/lib/thai-id";
import { calculateAge, EVENT_GENDER_LABEL } from "@/lib/labels";
import { ageAllowed, canUniversityModify, genderAllowed } from "@/lib/permissions";
import { deleteUpload, type StoredFile } from "@/lib/storage";
import { assertPersonEditable, findOrCreatePerson, softDeletePersonIfOrphan, updatePersonFields } from "@/services/person.service";
import { attachDocument } from "@/services/document.service";
import type { AthleteFormInput, AthleteUpdateInput } from "@/lib/validations/person";
import type { ListQuery } from "@/lib/validations/common";
import type { Prisma } from "@/generated/prisma/client";
import type { UniversityContext } from "@/lib/auth";

const log = createLogger("AthleteService");

export const PAGE_SIZE = 20;

/** Builds a person search filter: name, last 4 digits, or a full national ID (via blind index). */
export function personSearchWhere(q: string | undefined): Prisma.PersonWhereInput {
  if (!q) return {};
  const digits = normalizeNationalId(q);
  if (/^\d{13}$/.test(digits)) return { nationalIdHash: hashNationalId(digits) };
  if (/^\d{4}$/.test(digits)) return { nationalIdLast4: digits };
  const parts = q.split(/\s+/).filter(Boolean).slice(0, 3);
  return {
    AND: parts.map((p) => ({
      OR: [
        { firstName: { contains: p, mode: "insensitive" as const } },
        { lastName: { contains: p, mode: "insensitive" as const } },
        { phone: { contains: p } },
      ],
    })),
  };
}

/** Persons of the university that have at least one active athlete registration. */
export async function listAthletes(universityId: string, query: ListQuery) {
  log.start("listAthletes", { universityId, query });
  const regFilter: Prisma.AthleteRegistrationWhereInput = {
    ...TEAM_REG,
    ...(query.status ? { status: query.status as Prisma.EnumReviewStatusFilter["equals"] } : {}),
    ...(query.sport ? { entry: { sportEvent: { sportId: query.sport } } } : {}),
  };
  const where: Prisma.PersonWhereInput = {
    universityId,
    deletedAt: null,
    registrations: { some: regFilter },
    ...personSearchWhere(query.q),
  };
  const [total, items] = await Promise.all([
    prisma.person.count({ where }),
    prisma.person.findMany({
      where,
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, prefix: true, firstName: true, lastName: true, gender: true, birthDate: true, nationalIdLast4: true, photoDocumentId: true,
        registrations: {
          where: TEAM_REG,
          select: { id: true, status: true, entry: { select: { sportEvent: { select: { nameTh: true, sport: { select: { nameTh: true } } } } } } },
        },
      },
    }),
  ]);
  log.end("listAthletes", { total, returned: items.length });
  return { items, total, page: query.page, pageSize: PAGE_SIZE };
}

export async function getAthlete(universityId: string, personId: string) {
  log.start("getAthlete", { universityId, personId });
  const person = await prisma.person.findFirst({
    where: { id: personId, universityId, deletedAt: null },
    include: {
      university: { select: { nameTh: true } },
      registrations: {
        where: { deletedAt: null },
        include: { entry: { include: { sportEvent: { include: { sport: true } } } } },
        orderBy: { createdAt: "asc" },
      },
      officialRoles: { where: TEAM_OFFICIAL, include: { sport: true } },
      documents: { where: { deletedAt: null, type: { not: "PHOTO" } }, orderBy: { createdAt: "desc" } },
    },
  });
  log.end("getAthlete", { found: Boolean(person) });
  return person;
}

/** Entries the university can register athletes into, grouped for the form. */
export async function getRegistrationOptions(universityId: string) {
  log.start("getRegistrationOptions", { universityId });
  const entries = await prisma.universitySportEntry.findMany({
    where: { universityId, deletedAt: null },
    include: {
      sportEvent: { include: { sport: true } },
      _count: { select: { registrations: { where: TEAM_REG } } },
    },
    orderBy: [{ sportEvent: { sport: { sortOrder: "asc" } } }, { sportEvent: { sortOrder: "asc" } }],
  });
  const options = entries.map((e) => ({
    entryId: e.id,
    sportId: e.sportEvent.sportId,
    sportName: e.sportEvent.sport.nameTh,
    eventName: e.sportEvent.nameTh,
    gender: e.sportEvent.gender,
    genderLabel: EVENT_GENDER_LABEL[e.sportEvent.gender],
    minAge: e.sportEvent.minAge,
    maxAge: e.sportEvent.maxAge,
    count: e._count.registrations,
    max: e.sportEvent.maxAthletes,
    status: e.status,
    available: canUniversityModify(e.status) && e.sportEvent.isOpen && e.sportEvent.sport.isOpen,
  }));
  log.end("getRegistrationOptions", { count: options.length });
  return options;
}

interface RuleContext {
  universityId: string;
  personId: string | null;
  gender: "MALE" | "FEMALE";
  birthDate: Date;
  /** entry IDs that should exist after the change */
  targetEntryIds: string[];
  /** entry IDs that are newly added by this change */
  newEntryIds: string[];
  /** self-registration applications don't take a team slot yet */
  skipCapacity?: boolean;
}

/** Validates competition rules for the resulting set of registrations. */
export async function validateRegistrationRules(tx: Prisma.TransactionClient, rc: RuleContext) {
  log.start("validateRegistrationRules", { universityId: rc.universityId, personId: rc.personId, targets: rc.targetEntryIds.length });
  const entries = await tx.universitySportEntry.findMany({
    where: { id: { in: rc.targetEntryIds }, universityId: rc.universityId, deletedAt: null },
    include: {
      sportEvent: { include: { sport: true } },
      _count: { select: { registrations: { where: TEAM_REG } } },
    },
  });
  if (entries.length !== rc.targetEntryIds.length) throw new UserFacingError("ไม่พบรายการแข่งขันที่เลือกบางรายการ");

  const age = calculateAge(rc.birthDate);
  const perSport = new Map<string, { name: string; max: number | null; count: number }>();

  for (const e of entries) {
    const ev = e.sportEvent;
    const label = `${ev.sport.nameTh} - ${ev.nameTh}`;
    if (!genderAllowed(ev.gender, rc.gender)) throw new UserFacingError(`${label} รับเฉพาะ${EVENT_GENDER_LABEL[ev.gender]}`);
    if (!ageAllowed(age, ev.minAge, ev.maxAge)) {
      const range = [ev.minAge !== null ? `ตั้งแต่ ${ev.minAge} ปี` : "", ev.maxAge !== null ? `ไม่เกิน ${ev.maxAge} ปี` : ""].filter(Boolean).join(" ");
      throw new UserFacingError(`${label} กำหนดอายุ ${range}`);
    }
    if (rc.newEntryIds.includes(e.id)) {
      if (!canUniversityModify(e.status)) throw new UserFacingError(`${label} อยู่ระหว่างหรือผ่านการตรวจสอบแล้ว ไม่สามารถเพิ่มนักกีฬาได้`);
      if (!ev.isOpen || !ev.sport.isOpen) throw new UserFacingError(`${label} ปิดรับสมัครแล้ว`);
      if (!rc.skipCapacity && e._count.registrations >= ev.maxAthletes) throw new UserFacingError(`${label} มีนักกีฬาครบ ${ev.maxAthletes} คนแล้ว`);
    }
    const s = perSport.get(ev.sportId) ?? { name: ev.sport.nameTh, max: ev.sport.maxEventsPerAthlete, count: 0 };
    s.count++;
    perSport.set(ev.sportId, s);
  }
  for (const s of perSport.values()) {
    if (s.max !== null && s.count > s.max) throw new UserFacingError(`${s.name} อนุญาตให้นักกีฬา 1 คนสมัครได้ไม่เกิน ${s.max} รายการ`);
  }
  log.end("validateRegistrationRules", { ok: true });
}


export async function createAthlete(ctx: UniversityContext, input: AthleteFormInput, photo: StoredFile | null) {
  log.start("createAthlete", { universityId: ctx.universityId, entryIds: input.entryIds, hasPhoto: Boolean(photo) });
  try {
    const entryIds = [...new Set(input.entryIds)];
    const personId = await prisma.$transaction(async (tx) => {
      const { nationalId, entryIds: _ignored, ...fields } = input;
      void _ignored;
      const { person, reused } = await findOrCreatePerson(tx, ctx.universityId, nationalId, fields);

      const existing = await tx.athleteRegistration.findMany({ where: { personId: person.id, deletedAt: null }, select: { entryId: true } });
      const existingIds = existing.map((r) => r.entryId);
      const duplicate = entryIds.filter((id) => existingIds.includes(id));
      if (duplicate.length > 0) throw new UserFacingError("บุคคลนี้ลงทะเบียนในรายการที่เลือกไว้แล้ว (ข้อมูลซ้ำ)");

      await validateRegistrationRules(tx, {
        universityId: ctx.universityId,
        personId: person.id,
        gender: reused ? person.gender : fields.gender,
        birthDate: reused && person.birthDate ? person.birthDate : fields.birthDate,
        targetEntryIds: [...existingIds, ...entryIds],
        newEntryIds: entryIds,
      });

      for (const entryId of entryIds) {
        await tx.athleteRegistration.upsert({
          where: { personId_entryId: { personId: person.id, entryId } },
          update: { deletedAt: null, status: "SUBMITTED", reviewNote: null, reviewedAt: null, reviewedById: null },
          create: { universityId: ctx.universityId, personId: person.id, entryId, status: "SUBMITTED" },
        });
      }
      if (photo) await attachDocument(tx, { universityId: ctx.universityId, personId: person.id, userId: ctx.user.id, type: "PHOTO", stored: photo });
      await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "ATHLETE_REGISTERED", entityType: "Person", entityId: person.id, details: { entryIds, reused } }, tx);
      return person.id;
    });
    log.end("createAthlete", { personId });
    return personId;
  } catch (error) {
    if (photo) await deleteUpload(photo.storageKey);
    log.error("createAthlete", "failed", { error, universityId: ctx.universityId });
    throw error;
  }
}

export async function updateAthlete(ctx: UniversityContext, personId: string, input: AthleteUpdateInput, photo: StoredFile | null) {
  log.start("updateAthlete", { universityId: ctx.universityId, personId, entryIds: input.entryIds });
  try {
    await prisma.$transaction(async (tx) => {
      const person = await tx.person.findFirst({ where: { id: personId, universityId: ctx.universityId, deletedAt: null } });
      if (!person) throw new UserFacingError("ไม่พบข้อมูลนักกีฬา");
      await assertPersonEditable(tx, personId);

      const current = await tx.athleteRegistration.findMany({ where: { personId, deletedAt: null }, select: { id: true, entryId: true, status: true } });
      const desired = new Set(input.entryIds);
      // Locked registrations (pending / approved / rejected) always stay.
      for (const r of current) if (!canUniversityModify(r.status)) desired.add(r.entryId);
      const currentIds = current.map((r) => r.entryId);
      const toAdd = [...desired].filter((id) => !currentIds.includes(id));
      const toRemove = current.filter((r) => !desired.has(r.entryId));

      const { nationalId, entryIds: _ignored, ...fields } = input;
      void _ignored;
      await validateRegistrationRules(tx, {
        universityId: ctx.universityId,
        personId,
        gender: fields.gender,
        birthDate: fields.birthDate,
        targetEntryIds: [...desired],
        newEntryIds: toAdd,
      });
      await updatePersonFields(tx, ctx.universityId, personId, nationalId, fields);

      for (const r of toRemove) await tx.athleteRegistration.update({ where: { id: r.id }, data: { deletedAt: new Date() } });
      for (const entryId of toAdd) {
        await tx.athleteRegistration.upsert({
          where: { personId_entryId: { personId, entryId } },
          update: { deletedAt: null, status: "SUBMITTED", reviewNote: null, reviewedAt: null, reviewedById: null },
          create: { universityId: ctx.universityId, personId, entryId, status: "SUBMITTED" },
        });
      }
      // Data was corrected → registrations sent back for revision are re-submitted.
      await tx.athleteRegistration.updateMany({ where: { personId, deletedAt: null, status: "REVISION_REQUIRED" }, data: { status: "SUBMITTED" } });
      if (photo) await attachDocument(tx, { universityId: ctx.universityId, personId, userId: ctx.user.id, type: "PHOTO", stored: photo });
      await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "ATHLETE_UPDATED", entityType: "Person", entityId: personId, details: { added: toAdd.length, removed: toRemove.length } }, tx);
    });
    log.end("updateAthlete", { personId });
  } catch (error) {
    if (photo) await deleteUpload(photo.storageKey);
    log.error("updateAthlete", "failed", { error, personId });
    throw error;
  }
}

/** Cancels one registration (soft delete). Allowed only while still editable. */
export async function cancelRegistration(ctx: UniversityContext, registrationId: string) {
  log.start("cancelRegistration", { universityId: ctx.universityId, registrationId });
  const personDeleted = await prisma.$transaction(async (tx) => {
    const reg = await tx.athleteRegistration.findFirst({ where: { id: registrationId, universityId: ctx.universityId, deletedAt: null } });
    if (!reg) throw new UserFacingError("ไม่พบรายการลงทะเบียน");
    if (!canUniversityModify(reg.status)) throw new UserFacingError("รายการนี้อยู่ระหว่างหรือผ่านการตรวจสอบแล้ว ไม่สามารถยกเลิกได้");
    await tx.athleteRegistration.update({ where: { id: reg.id }, data: { deletedAt: new Date() } });
    const orphan = await softDeletePersonIfOrphan(tx, reg.personId);
    await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "ATHLETE_REGISTRATION_CANCELLED", entityType: "AthleteRegistration", entityId: reg.id }, tx);
    return orphan;
  });
  log.end("cancelRegistration", { personDeleted });
  return personDeleted;
}

/** Removes an athlete entirely (all editable registrations). */
export async function deleteAthlete(ctx: UniversityContext, personId: string) {
  log.start("deleteAthlete", { universityId: ctx.universityId, personId });
  await prisma.$transaction(async (tx) => {
    const person = await tx.person.findFirst({ where: { id: personId, universityId: ctx.universityId, deletedAt: null } });
    if (!person) throw new UserFacingError("ไม่พบข้อมูลนักกีฬา");
    const regs = await tx.athleteRegistration.findMany({ where: { personId, deletedAt: null } });
    if (regs.some((r) => !canUniversityModify(r.status))) {
      throw new UserFacingError("มีรายการที่อยู่ระหว่างหรือผ่านการตรวจสอบแล้ว ไม่สามารถลบนักกีฬาได้");
    }
    await tx.athleteRegistration.updateMany({ where: { personId, deletedAt: null }, data: { deletedAt: new Date() } });
    await softDeletePersonIfOrphan(tx, personId);
    await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "ATHLETE_DELETED", entityType: "Person", entityId: personId }, tx);
  });
  log.end("deleteAthlete", { personId });
}

/** Duplicate check used by the form (live feedback) — scoped to existence only. */
export async function checkNationalIdDuplicate(universityId: string, nationalId: string, excludePersonId?: string) {
  log.start("checkNationalIdDuplicate", { universityId });
  const person = await prisma.person.findUnique({ where: { nationalIdHash: hashNationalId(nationalId) } });
  let result: "none" | "own" | "other" = "none";
  if (person && person.deletedAt === null && person.id !== excludePersonId) result = person.universityId === universityId ? "own" : "other";
  log.end("checkNationalIdDuplicate", { result });
  return { result, personId: result === "own" ? person!.id : null };
}
