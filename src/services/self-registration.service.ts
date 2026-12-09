import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { generateToken } from "@/lib/crypto";
import { UserFacingError } from "@/lib/action-result";
import { EVENT_GENDER_LABEL } from "@/lib/labels";
import { canUniversityModify } from "@/lib/permissions";
import { TEAM_OFFICIAL, TEAM_REG } from "@/lib/registration-filters";
import { deleteUpload, type StoredFile } from "@/lib/storage";
import { findOrCreatePerson, softDeletePersonIfOrphan } from "@/services/person.service";
import { attachDocument } from "@/services/document.service";
import { validateRegistrationRules } from "@/services/athlete.service";
import { assertSportAllowed } from "@/services/official.service";
import type { SelfRegisterInput, SelfRegisterOfficialInput } from "@/lib/validations/person";
import type { UniversityContext } from "@/lib/auth";

const log = createLogger("SelfRegistrationService");

/** Bump when the consent wording changes; stored with each person's consent. */
export const CONSENT_VERSION = "TSG2570-v2";

// ─────────────── Link management (university coordinator) ───────────────

export async function getRegistrationLink(universityId: string) {
  log.start("getRegistrationLink", { universityId });
  const u = await prisma.university.findUniqueOrThrow({
    where: { id: universityId },
    select: { registrationToken: true, registrationLinkOpen: true },
  });
  log.end("getRegistrationLink", { hasToken: Boolean(u.registrationToken), open: u.registrationLinkOpen });
  return u;
}

/** open: create token if missing · close: disable · regenerate: new token (old link stops working). */
export async function updateRegistrationLink(ctx: UniversityContext, op: "open" | "close" | "regenerate") {
  log.start("updateRegistrationLink", { universityId: ctx.universityId, op });
  const current = await getRegistrationLink(ctx.universityId);
  const data =
    op === "close"
      ? { registrationLinkOpen: false }
      : { registrationLinkOpen: true, registrationToken: op === "regenerate" || !current.registrationToken ? generateToken(24) : current.registrationToken };
  await prisma.university.update({ where: { id: ctx.universityId }, data });
  await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: `REGISTRATION_LINK_${op.toUpperCase()}`, entityType: "University", entityId: ctx.universityId });
  log.end("updateRegistrationLink", { op });
}

// ─────────────── Public form ───────────────

/** Resolves an open link to its university and the events athletes may apply for. Null = invalid/closed link. */
export async function getPublicForm(token: string) {
  log.start("getPublicForm");
  const university = await prisma.university.findFirst({
    where: { registrationToken: token, registrationLinkOpen: true, isActive: true, deletedAt: null },
    select: { id: true, nameTh: true },
  });
  if (!university) {
    log.end("getPublicForm", { found: false });
    return null;
  }
  const entries = await prisma.universitySportEntry.findMany({
      where: { universityId: university.id, deletedAt: null, sportEvent: { deletedAt: null, isOpen: true, sport: { deletedAt: null, isOpen: true } } },
      include: { sportEvent: { include: { sport: true } } },
      orderBy: [{ sportEvent: { sport: { sortOrder: "asc" } } }, { sportEvent: { sortOrder: "asc" } }],
    });
  const options = entries
    .filter((e) => canUniversityModify(e.status))
    .map((e) => ({
      entryId: e.id,
      sportName: e.sportEvent.sport.nameTh,
      eventName: e.sportEvent.nameTh,
      gender: e.sportEvent.gender,
      genderLabel: EVENT_GENDER_LABEL[e.sportEvent.gender],
      minAge: e.sportEvent.minAge,
      maxAge: e.sportEvent.maxAge,
    }));
  // Officials attach to a whole sport: any sport the university entered (and is still open) qualifies.
  const officialSports = [...new Map(entries.map((e) => [e.sportEvent.sport.id, { id: e.sportEvent.sport.id, nameTh: e.sportEvent.sport.nameTh }])).values()];
  const result = { university, options, officialSports };
  log.end("getPublicForm", { universityId: university.id, options: options.length, officialSports: officialSports.length });
  return result;
}

/** Creates APPLIED registrations for a person who registered themselves through the link. */
/** Self-registration may add a sign-in e-mail, but never replaces one the university already set. */
async function setEmailIfMissing(tx: Prisma.TransactionClient, personId: string, email: string | null) {
  if (!email) return;
  const owner = await tx.person.findUnique({ where: { email }, select: { id: true } });
  if (owner && owner.id !== personId) throw new UserFacingError("อีเมลนี้ถูกใช้ลงทะเบียนแล้ว กรุณาใช้อีเมลอื่นหรือติดต่อตัวแทนมหาวิทยาลัย");
  await tx.person.updateMany({ where: { id: personId, email: null }, data: { email } });
}

export async function selfRegister(token: string, input: SelfRegisterInput, photo: StoredFile | null, proof: StoredFile) {
  log.start("selfRegister", { entryIds: input.entryIds, hasPhoto: Boolean(photo) });
  try {
    const form = await getPublicForm(token);
    if (!form) throw new UserFacingError("ลิงก์ลงทะเบียนนี้ปิดแล้วหรือไม่ถูกต้อง กรุณาติดต่อตัวแทนมหาวิทยาลัย");
    const universityId = form.university.id;
    const entryIds = [...new Set(input.entryIds)];
    if (!entryIds.every((id) => form.options.some((o) => o.entryId === id))) throw new UserFacingError("รายการแข่งขันที่เลือกไม่เปิดรับสมัคร");

    const personId = await prisma.$transaction(async (tx) => {
      const { nationalId, entryIds: _e, consent: _c, email, ...fields } = input;
      void _e;
      void _c;
      // An existing person's data is not overwritten from the public form (only coordinators edit it).
      const { person, reused } = await findOrCreatePerson(tx, universityId, nationalId, fields);
      await tx.person.update({ where: { id: person.id }, data: { consentAt: new Date(), consentVersion: CONSENT_VERSION } });
      await setEmailIfMissing(tx, person.id, email);

      const existing = await tx.athleteRegistration.findMany({ where: { personId: person.id, deletedAt: null }, select: { entryId: true } });
      const existingIds = existing.map((r) => r.entryId);
      if (entryIds.some((id) => existingIds.includes(id))) throw new UserFacingError("ท่านได้สมัครรายการที่เลือกไว้แล้ว");

      await validateRegistrationRules(tx, {
        universityId,
        personId: person.id,
        gender: reused ? person.gender : fields.gender,
        birthDate: reused && person.birthDate ? person.birthDate : fields.birthDate,
        targetEntryIds: [...existingIds, ...entryIds],
        newEntryIds: entryIds,
        skipCapacity: true,
      });

      for (const entryId of entryIds) {
        await tx.athleteRegistration.upsert({
          where: { personId_entryId: { personId: person.id, entryId } },
          update: { deletedAt: null, status: "APPLIED", reviewNote: null, reviewedAt: null, reviewedById: null },
          create: { universityId, personId: person.id, entryId, status: "APPLIED" },
        });
      }
      await attachDocument(tx, { universityId, personId: person.id, userId: null, type: "PERSONNEL_PROOF", stored: proof });
      if (photo) await attachDocument(tx, { universityId, personId: person.id, userId: null, type: "PHOTO", stored: photo });
      await writeAudit({ universityId, action: "ATHLETE_SELF_REGISTERED", entityType: "Person", entityId: person.id, details: { entryIds, consentVersion: CONSENT_VERSION } }, tx);
      return person.id;
    });
    log.end("selfRegister", { personId });
    return { universityName: form.university.nameTh };
  } catch (error) {
    await deleteUpload(proof.storageKey);
    if (photo) await deleteUpload(photo.storageKey);
    log.error("selfRegister", "failed", { error });
    throw error;
  }
}

/** Creates an APPLIED team-official record for a manager/controller/coach who registered through the link. */
export async function selfRegisterOfficial(token: string, input: SelfRegisterOfficialInput, photo: StoredFile | null, proof: StoredFile) {
  log.start("selfRegisterOfficial", { sportId: input.sportId, position: input.position, hasPhoto: Boolean(photo) });
  try {
    const form = await getPublicForm(token);
    if (!form) throw new UserFacingError("ลิงก์ลงทะเบียนนี้ปิดแล้วหรือไม่ถูกต้อง กรุณาติดต่อตัวแทนมหาวิทยาลัย");
    const universityId = form.university.id;
    if (!form.officialSports.some((s) => s.id === input.sportId)) throw new UserFacingError("ชนิดกีฬาที่เลือกไม่เปิดรับสมัคร");

    const personId = await prisma.$transaction(async (tx) => {
      const { nationalId, sportId, position, consent: _c, email, ...fields } = input;
      void _c;
      // An existing person's data is not overwritten from the public form (only coordinators edit it).
      const { person } = await findOrCreatePerson(tx, universityId, nationalId, fields);
      await tx.person.update({ where: { id: person.id }, data: { consentAt: new Date(), consentVersion: CONSENT_VERSION } });
      await setEmailIfMissing(tx, person.id, email);

      const existing = await tx.teamOfficial.findUnique({ where: { personId_sportId_position: { personId: person.id, sportId, position } } });
      if (existing && existing.deletedAt === null) throw new UserFacingError("ท่านได้สมัครตำแหน่งนี้ในชนิดกีฬาที่เลือกไว้แล้ว");
      if (existing) {
        await tx.teamOfficial.update({ where: { id: existing.id }, data: { deletedAt: null, status: "APPLIED", reviewNote: null, reviewedAt: null, reviewedById: null } });
      } else {
        await tx.teamOfficial.create({ data: { universityId, personId: person.id, sportId, position, status: "APPLIED" } });
      }
      await attachDocument(tx, { universityId, personId: person.id, userId: null, type: "PERSONNEL_PROOF", stored: proof });
      if (photo) await attachDocument(tx, { universityId, personId: person.id, userId: null, type: "PHOTO", stored: photo });
      await writeAudit({ universityId, action: "OFFICIAL_SELF_REGISTERED", entityType: "Person", entityId: person.id, details: { sportId, position, consentVersion: CONSENT_VERSION } }, tx);
      return person.id;
    });
    log.end("selfRegisterOfficial", { personId });
    return { universityName: form.university.nameTh };
  } catch (error) {
    await deleteUpload(proof.storageKey);
    if (photo) await deleteUpload(photo.storageKey);
    log.error("selfRegisterOfficial", "failed", { error });
    throw error;
  }
}

// ─────────────── Coordinator selection ───────────────

const APPLICANT_SELECT = {
  id: true, prefix: true, firstName: true, lastName: true, gender: true, birthDate: true, phone: true, nationalIdLast4: true, photoDocumentId: true, consentAt: true,
  documents: { where: { deletedAt: null, type: "PERSONNEL_PROOF" as const }, select: { id: true, originalName: true }, orderBy: { createdAt: "desc" as const }, take: 1 },
};

export async function listApplications(universityId: string) {
  log.start("listApplications", { universityId });
  const rows = await prisma.athleteRegistration.findMany({
    where: { universityId, deletedAt: null, status: "APPLIED", person: { deletedAt: null } },
    include: {
      person: { select: APPLICANT_SELECT },
      entry: {
        include: {
          sportEvent: { include: { sport: { select: { nameTh: true, sortOrder: true } } } },
          _count: { select: { registrations: { where: TEAM_REG } } },
        },
      },
    },
    orderBy: [{ entry: { sportEvent: { sport: { sortOrder: "asc" } } } }, { entry: { sportEvent: { sortOrder: "asc" } } }, { createdAt: "asc" }],
  });
  log.end("listApplications", { count: rows.length });
  return rows;
}

/** accept → joins the team (SUBMITTED) if a slot is free · decline → application withdrawn. */
export async function decideApplications(ctx: UniversityContext, ids: string[], decision: "accept" | "decline") {
  log.start("decideApplications", { universityId: ctx.universityId, count: ids.length, decision });
  const count = await prisma.$transaction(async (tx) => {
    const regs = await tx.athleteRegistration.findMany({
      where: { id: { in: ids }, universityId: ctx.universityId, deletedAt: null, status: "APPLIED" },
      include: { person: { select: { firstName: true, lastName: true } }, entry: { include: { sportEvent: { include: { sport: true } } } } },
    });
    if (regs.length !== ids.length) throw new UserFacingError("ไม่พบใบสมัครบางรายการ หรือมีการดำเนินการไปแล้ว");

    for (const r of regs) {
      if (decision === "decline") {
        await tx.athleteRegistration.update({ where: { id: r.id }, data: { deletedAt: new Date() } });
        await softDeletePersonIfOrphan(tx, r.personId);
        continue;
      }
      const ev = r.entry.sportEvent;
      const label = `${ev.sport.nameTh} - ${ev.nameTh}`;
      if (!canUniversityModify(r.entry.status)) throw new UserFacingError(`${label} อยู่ระหว่างหรือผ่านการตรวจสอบแล้ว ไม่สามารถรับเพิ่มได้`);
      // Counted inside the loop so a bulk accept can't overfill the team.
      const teamSize = await tx.athleteRegistration.count({ where: { entryId: r.entryId, ...TEAM_REG } });
      if (teamSize >= ev.maxAthletes) throw new UserFacingError(`${label} มีนักกีฬาครบ ${ev.maxAthletes} คนแล้ว (${r.person.firstName} ${r.person.lastName})`);
      await tx.athleteRegistration.update({ where: { id: r.id }, data: { status: "SUBMITTED" } });
    }
    await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: decision === "accept" ? "APPLICATION_ACCEPTED" : "APPLICATION_DECLINED", entityType: "AthleteRegistration", details: { ids } }, tx);
    return regs.length;
  });
  log.end("decideApplications", { count });
  return count;
}

export async function listOfficialApplications(universityId: string) {
  log.start("listOfficialApplications", { universityId });
  const rows = await prisma.teamOfficial.findMany({
    where: { universityId, deletedAt: null, status: "APPLIED", person: { deletedAt: null } },
    include: {
      person: { select: APPLICANT_SELECT },
      sport: { select: { nameTh: true, maxOfficials: true, _count: { select: { officials: { where: { universityId, ...TEAM_OFFICIAL } } } } } },
    },
    orderBy: [{ sport: { sortOrder: "asc" } }, { position: "asc" }, { createdAt: "asc" }],
  });
  log.end("listOfficialApplications", { count: rows.length });
  return rows;
}

/** accept → joins the team (SUBMITTED) if the sport still has a free official slot · decline → application withdrawn. */
export async function decideOfficialApplications(ctx: UniversityContext, ids: string[], decision: "accept" | "decline") {
  log.start("decideOfficialApplications", { universityId: ctx.universityId, count: ids.length, decision });
  const count = await prisma.$transaction(async (tx) => {
    const rows = await tx.teamOfficial.findMany({ where: { id: { in: ids }, universityId: ctx.universityId, deletedAt: null, status: "APPLIED" } });
    if (rows.length !== ids.length) throw new UserFacingError("ไม่พบใบสมัครบางรายการ หรือมีการดำเนินการไปแล้ว");
    for (const o of rows) {
      if (decision === "decline") {
        await tx.teamOfficial.update({ where: { id: o.id }, data: { deletedAt: new Date() } });
        await softDeletePersonIfOrphan(tx, o.personId);
        continue;
      }
      // Checked per row so a bulk accept can't exceed the sport's official quota.
      await assertSportAllowed(tx, ctx.universityId, o.sportId);
      await tx.teamOfficial.update({ where: { id: o.id }, data: { status: "SUBMITTED" } });
    }
    await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: decision === "accept" ? "OFFICIAL_APPLICATION_ACCEPTED" : "OFFICIAL_APPLICATION_DECLINED", entityType: "TeamOfficial", details: { ids } }, tx);
    return rows.length;
  });
  log.end("decideOfficialApplications", { count });
  return count;
}
