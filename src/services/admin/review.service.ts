import "server-only";
import { TEAM_OFFICIAL, TEAM_REG } from "@/lib/registration-filters";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { personSearchWhere } from "@/services/athlete.service";
import type { SessionUser } from "@/lib/auth";
import type { ListQuery } from "@/lib/validations/common";
import type { reviewSchema } from "@/lib/validations/admin";
import type { Prisma } from "@/generated/prisma/client";
import type { ReviewStatus } from "@/generated/prisma/enums";

const log = createLogger("AdminReviewService");

export const ADMIN_PAGE_SIZE = 25;
export type ReviewTarget = "entry" | "athlete" | "official";

type ReviewInput = z.infer<typeof reviewSchema>;

// APPLIED = link applications the university has not selected yet; never listed for admins.
const statusFilter = (s?: string) => (s && s !== "APPLIED" ? { status: s as ReviewStatus } : {});

export async function listEntriesAdmin(query: ListQuery) {
  log.start("listEntriesAdmin", query);
  const where: Prisma.UniversitySportEntryWhereInput = {
    deletedAt: null,
    ...statusFilter(query.status),
    ...(query.university ? { universityId: query.university } : {}),
    ...(query.sport ? { sportEvent: { sportId: query.sport } } : {}),
  };
  const [total, items] = await Promise.all([
    prisma.universitySportEntry.count({ where }),
    prisma.universitySportEntry.findMany({
      where,
      include: {
        university: { select: { code: true, nameTh: true, shortName: true } },
        sportEvent: { include: { sport: { select: { nameTh: true } } } },
        reviewedBy: { select: { displayName: true } },
        _count: { select: { registrations: { where: TEAM_REG } } },
      },
      orderBy: [{ submittedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (query.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
    }),
  ]);
  log.end("listEntriesAdmin", { total });
  return { items, total, page: query.page, pageSize: ADMIN_PAGE_SIZE };
}

export async function getEntryAdmin(id: string) {
  log.start("getEntryAdmin", { id });
  const entry = await prisma.universitySportEntry.findFirst({
    where: { id, deletedAt: null },
    include: {
      university: true,
      sportEvent: { include: { sport: true } },
      reviewedBy: { select: { displayName: true } },
      registrations: {
        where: TEAM_REG,
        include: { person: { select: { id: true, prefix: true, firstName: true, lastName: true, gender: true, birthDate: true, nationalIdLast4: true, photoDocumentId: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  log.end("getEntryAdmin", { found: Boolean(entry) });
  return entry;
}

export async function listAthleteRegistrationsAdmin(query: ListQuery) {
  log.start("listAthleteRegistrationsAdmin", query);
  const where: Prisma.AthleteRegistrationWhereInput = {
    ...TEAM_REG,
    ...statusFilter(query.status),
    ...(query.university ? { universityId: query.university } : {}),
    ...(query.sport ? { entry: { sportEvent: { sportId: query.sport } } } : {}),
    person: { deletedAt: null, ...personSearchWhere(query.q) },
  };
  const [total, items] = await Promise.all([
    prisma.athleteRegistration.count({ where }),
    prisma.athleteRegistration.findMany({
      where,
      include: {
        university: { select: { shortName: true, nameTh: true } },
        person: { select: { id: true, prefix: true, firstName: true, lastName: true, gender: true, birthDate: true, nationalIdLast4: true, photoDocumentId: true } },
        entry: { select: { status: true, sportEvent: { select: { nameTh: true, sport: { select: { nameTh: true } } } } } },
      },
      orderBy: [{ updatedAt: "desc" }],
      skip: (query.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
    }),
  ]);
  log.end("listAthleteRegistrationsAdmin", { total });
  return { items, total, page: query.page, pageSize: ADMIN_PAGE_SIZE };
}

export async function listOfficialsAdmin(query: ListQuery) {
  log.start("listOfficialsAdmin", query);
  const where: Prisma.TeamOfficialWhereInput = {
    ...TEAM_OFFICIAL,
    ...statusFilter(query.status),
    ...(query.university ? { universityId: query.university } : {}),
    ...(query.sport ? { sportId: query.sport } : {}),
    person: { deletedAt: null, ...personSearchWhere(query.q) },
  };
  const [total, items] = await Promise.all([
    prisma.teamOfficial.count({ where }),
    prisma.teamOfficial.findMany({
      where,
      include: {
        university: { select: { shortName: true, nameTh: true } },
        person: { select: { id: true, prefix: true, firstName: true, lastName: true, gender: true, phone: true, nationalIdLast4: true, photoDocumentId: true } },
        sport: { select: { nameTh: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
      skip: (query.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
    }),
  ]);
  log.end("listOfficialsAdmin", { total });
  return { items, total, page: query.page, pageSize: ADMIN_PAGE_SIZE };
}

/** Applies an admin decision to many records at once (transactional, audited). */
export async function reviewRecords(admin: SessionUser, target: ReviewTarget, input: ReviewInput) {
  log.start("reviewRecords", { target, count: input.ids.length, status: input.status });
  const data = {
    status: input.status as ReviewStatus,
    reviewNote: input.note,
    reviewedAt: new Date(),
    reviewedById: admin.id,
  };
  const where = { id: { in: input.ids }, deletedAt: null, status: { not: "APPLIED" as const } };
  const count = await prisma.$transaction(async (tx) => {
    let result: { count: number };
    if (target === "entry") result = await tx.universitySportEntry.updateMany({ where, data });
    else if (target === "athlete") result = await tx.athleteRegistration.updateMany({ where, data });
    else result = await tx.teamOfficial.updateMany({ where, data });
    if (result.count === 0) throw new UserFacingError("ไม่พบรายการที่เลือก");
    await writeAudit(
      { userId: admin.id, action: `REVIEW_${target.toUpperCase()}_${input.status}`, entityType: target, details: { ids: input.ids, note: input.note } },
      tx,
    );
    return result.count;
  });
  log.end("reviewRecords", { updated: count });
  return count;
}

export async function listDocumentsAdmin(query: ListQuery & { type?: string }) {
  log.start("listDocumentsAdmin", query);
  const where: Prisma.RegistrationDocumentWhereInput = {
    deletedAt: null,
    ...(query.university ? { universityId: query.university } : {}),
    ...(query.type ? { type: query.type as Prisma.EnumDocumentTypeFilter["equals"] } : {}),
    ...(query.q ? { person: personSearchWhere(query.q) } : {}),
  };
  const [total, items] = await Promise.all([
    prisma.registrationDocument.count({ where }),
    prisma.registrationDocument.findMany({
      where,
      include: {
        university: { select: { shortName: true } },
        person: { select: { prefix: true, firstName: true, lastName: true } },
        uploadedBy: { select: { username: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
    }),
  ]);
  log.end("listDocumentsAdmin", { total });
  return { items, total, page: query.page, pageSize: ADMIN_PAGE_SIZE };
}

export async function deleteDocumentAdmin(admin: SessionUser, id: string) {
  log.start("deleteDocumentAdmin", { id });
  const doc = await prisma.registrationDocument.findFirst({ where: { id, deletedAt: null } });
  if (!doc) throw new UserFacingError("ไม่พบเอกสาร");
  await prisma.$transaction(async (tx) => {
    await tx.person.updateMany({ where: { photoDocumentId: id }, data: { photoDocumentId: null } });
    await tx.registrationDocument.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAudit({ userId: admin.id, universityId: doc.universityId, action: "DOCUMENT_DELETED", entityType: "RegistrationDocument", entityId: id }, tx);
  });
  log.end("deleteDocumentAdmin", { id });
}

/** Lookup lists for filters. */
export async function getFilterOptions() {
  log.start("getFilterOptions");
  const [universities, sports] = await Promise.all([
    prisma.university.findMany({ where: { deletedAt: null }, orderBy: { code: "asc" }, select: { id: true, nameTh: true, shortName: true } }),
    prisma.sport.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" }, select: { id: true, nameTh: true } }),
  ]);
  log.end("getFilterOptions", { universities: universities.length, sports: sports.length });
  return { universities, sports };
}
