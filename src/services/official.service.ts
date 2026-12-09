import "server-only";
import { prisma } from "@/lib/prisma";
import { TEAM_OFFICIAL } from "@/lib/registration-filters";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { canUniversityModify } from "@/lib/permissions";
import { deleteUpload, type StoredFile } from "@/lib/storage";
import { assertPersonEditable, findOrCreatePerson, softDeletePersonIfOrphan, updatePersonFields } from "@/services/person.service";
import { attachDocument } from "@/services/document.service";
import { personSearchWhere, PAGE_SIZE } from "@/services/athlete.service";
import type { OfficialFormInput, OfficialUpdateInput } from "@/lib/validations/person";
import type { ListQuery } from "@/lib/validations/common";
import type { Prisma } from "@/generated/prisma/client";
import type { UniversityContext } from "@/lib/auth";

const log = createLogger("OfficialService");

export async function listOfficials(universityId: string, query: ListQuery & { position?: string }) {
  log.start("listOfficials", { universityId, query });
  const where: Prisma.TeamOfficialWhereInput = {
    universityId,
    ...TEAM_OFFICIAL,
    ...(query.status && query.status !== "APPLIED" ? { status: query.status as Prisma.EnumReviewStatusFilter["equals"] } : {}),
    ...(query.sport ? { sportId: query.sport } : {}),
    ...(query.position ? { position: query.position as Prisma.EnumOfficialPositionFilter["equals"] } : {}),
    person: { deletedAt: null, ...personSearchWhere(query.q) },
  };
  const [total, items] = await Promise.all([
    prisma.teamOfficial.count({ where }),
    prisma.teamOfficial.findMany({
      where,
      include: {
        person: { select: { id: true, prefix: true, firstName: true, lastName: true, gender: true, phone: true, nationalIdLast4: true, photoDocumentId: true } },
        sport: { select: { nameTh: true } },
      },
      orderBy: [{ sport: { sortOrder: "asc" } }, { position: "asc" }, { createdAt: "asc" }],
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  log.end("listOfficials", { total, returned: items.length });
  return { items, total, page: query.page, pageSize: PAGE_SIZE };
}

export async function getOfficial(universityId: string, officialId: string) {
  log.start("getOfficial", { universityId, officialId });
  const official = await prisma.teamOfficial.findFirst({
    where: { id: officialId, universityId, ...TEAM_OFFICIAL },
    include: {
      sport: true,
      university: { select: { nameTh: true } },
      person: {
        include: {
          officialRoles: { where: TEAM_OFFICIAL, include: { sport: true } },
          registrations: { where: { deletedAt: null }, include: { entry: { include: { sportEvent: { include: { sport: true } } } } } },
        },
      },
    },
  });
  log.end("getOfficial", { found: Boolean(official) });
  return official;
}

/** Sports in which this university has at least one active entry. */
export async function getOfficialSportOptions(universityId: string) {
  log.start("getOfficialSportOptions", { universityId });
  const sports = await prisma.sport.findMany({
    where: { deletedAt: null, events: { some: { entries: { some: { universityId, deletedAt: null } } } } },
    orderBy: { sortOrder: "asc" },
    select: { id: true, nameTh: true, isOpen: true, maxOfficials: true, officials: { where: { universityId, ...TEAM_OFFICIAL }, select: { id: true } } },
  });
  const result = sports.map((s) => ({ id: s.id, nameTh: s.nameTh, isOpen: s.isOpen, max: s.maxOfficials, count: s.officials.length }));
  log.end("getOfficialSportOptions", { count: result.length });
  return result;
}

export async function assertSportAllowed(tx: Prisma.TransactionClient, universityId: string, sportId: string, excludeOfficialId?: string) {
  const sport = await tx.sport.findFirst({
    where: { id: sportId, deletedAt: null, events: { some: { entries: { some: { universityId, deletedAt: null } } } } },
  });
  if (!sport) throw new UserFacingError("กรุณาส่งรายการแข่งขันของชนิดกีฬานี้ก่อนเพิ่มผู้ควบคุมทีม");
  if (!sport.isOpen) throw new UserFacingError(`${sport.nameTh} ปิดรับสมัครแล้ว`);
  const count = await tx.teamOfficial.count({
    where: { universityId, sportId, ...TEAM_OFFICIAL, ...(excludeOfficialId ? { id: { not: excludeOfficialId } } : {}) },
  });
  if (count >= sport.maxOfficials) throw new UserFacingError(`${sport.nameTh} มีผู้ควบคุมทีม/ผู้ฝึกสอนครบ ${sport.maxOfficials} คนแล้ว`);
}


export async function createOfficial(ctx: UniversityContext, input: OfficialFormInput, photo: StoredFile | null) {
  log.start("createOfficial", { universityId: ctx.universityId, sportId: input.sportId, position: input.position });
  try {
    const id = await prisma.$transaction(async (tx) => {
      await assertSportAllowed(tx, ctx.universityId, input.sportId);
      const { nationalId, sportId, position, ...fields } = input;
      const { person } = await findOrCreatePerson(tx, ctx.universityId, nationalId, fields);
      const existing = await tx.teamOfficial.findUnique({ where: { personId_sportId_position: { personId: person.id, sportId, position } } });
      if (existing && existing.deletedAt === null) throw new UserFacingError("บุคคลนี้ลงทะเบียนในตำแหน่งและชนิดกีฬานี้แล้ว (ข้อมูลซ้ำ)");
      const official = existing
        ? await tx.teamOfficial.update({ where: { id: existing.id }, data: { deletedAt: null, status: "SUBMITTED", reviewNote: null, reviewedAt: null, reviewedById: null } })
        : await tx.teamOfficial.create({ data: { universityId: ctx.universityId, personId: person.id, sportId, position, status: "SUBMITTED" } });
      if (photo) await attachDocument(tx, { universityId: ctx.universityId, personId: person.id, userId: ctx.user.id, type: "PHOTO", stored: photo });
      await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "OFFICIAL_REGISTERED", entityType: "TeamOfficial", entityId: official.id }, tx);
      return official.id;
    });
    log.end("createOfficial", { officialId: id });
    return id;
  } catch (error) {
    if (photo) await deleteUpload(photo.storageKey);
    log.error("createOfficial", "failed", { error });
    throw error;
  }
}

export async function updateOfficial(ctx: UniversityContext, officialId: string, input: OfficialUpdateInput, photo: StoredFile | null) {
  log.start("updateOfficial", { universityId: ctx.universityId, officialId });
  try {
    await prisma.$transaction(async (tx) => {
      const official = await tx.teamOfficial.findFirst({ where: { id: officialId, universityId: ctx.universityId, ...TEAM_OFFICIAL } });
      if (!official) throw new UserFacingError("ไม่พบข้อมูลผู้ควบคุมทีม");
      if (!canUniversityModify(official.status)) throw new UserFacingError("รายการนี้อยู่ระหว่างหรือผ่านการตรวจสอบแล้ว ไม่สามารถแก้ไขได้");
      await assertPersonEditable(tx, official.personId);
      const { nationalId, sportId, position, ...fields } = input;
      if (sportId !== official.sportId) await assertSportAllowed(tx, ctx.universityId, sportId, officialId);
      if (sportId !== official.sportId || position !== official.position) {
        const clash = await tx.teamOfficial.findUnique({ where: { personId_sportId_position: { personId: official.personId, sportId, position } } });
        if (clash && clash.id !== officialId) {
          if (clash.deletedAt === null) throw new UserFacingError("บุคคลนี้ลงทะเบียนในตำแหน่งและชนิดกีฬานี้แล้ว (ข้อมูลซ้ำ)");
          await tx.teamOfficial.delete({ where: { id: clash.id } });
        }
      }
      await updatePersonFields(tx, ctx.universityId, official.personId, nationalId, fields);
      await tx.teamOfficial.update({ where: { id: officialId }, data: { sportId, position, status: "SUBMITTED" } });
      if (photo) await attachDocument(tx, { universityId: ctx.universityId, personId: official.personId, userId: ctx.user.id, type: "PHOTO", stored: photo });
      await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "OFFICIAL_UPDATED", entityType: "TeamOfficial", entityId: officialId }, tx);
    });
    log.end("updateOfficial", { officialId });
  } catch (error) {
    if (photo) await deleteUpload(photo.storageKey);
    log.error("updateOfficial", "failed", { error });
    throw error;
  }
}

export async function deleteOfficial(ctx: UniversityContext, officialId: string) {
  log.start("deleteOfficial", { universityId: ctx.universityId, officialId });
  await prisma.$transaction(async (tx) => {
    const official = await tx.teamOfficial.findFirst({ where: { id: officialId, universityId: ctx.universityId, ...TEAM_OFFICIAL } });
    if (!official) throw new UserFacingError("ไม่พบข้อมูลผู้ควบคุมทีม");
    if (!canUniversityModify(official.status)) throw new UserFacingError("รายการนี้อยู่ระหว่างหรือผ่านการตรวจสอบแล้ว ไม่สามารถลบได้");
    await tx.teamOfficial.update({ where: { id: officialId }, data: { deletedAt: new Date() } });
    await softDeletePersonIfOrphan(tx, official.personId);
    await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "OFFICIAL_DELETED", entityType: "TeamOfficial", entityId: officialId }, tx);
  });
  log.end("deleteOfficial", { officialId });
}
