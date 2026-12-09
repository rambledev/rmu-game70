import "server-only";
import { createLogger } from "@/lib/logger";
import { encryptPII, hashNationalId } from "@/lib/crypto";
import { UserFacingError } from "@/lib/action-result";
import type { Prisma, Person } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import type { UniversityContext } from "@/lib/auth";

const log = createLogger("PersonService");

export interface PersonFields {
  prefix: string;
  firstName: string;
  lastName: string;
  gender: "MALE" | "FEMALE";
  birthDate?: Date | null;
  phone: string | null;
}

function piiFields(nationalId: string) {
  return {
    nationalIdHash: hashNationalId(nationalId),
    nationalIdEnc: encryptPII(nationalId),
    nationalIdLast4: nationalId.slice(-4),
  };
}

/**
 * Returns the person for a national ID inside the caller's university, creating
 * (or restoring a soft-deleted) record when needed. A person actively owned by
 * another university is rejected — one person, one university.
 */
export async function findOrCreatePerson(
  tx: Prisma.TransactionClient,
  universityId: string,
  nationalId: string,
  fields: PersonFields,
): Promise<{ person: Person; reused: boolean }> {
  log.start("findOrCreatePerson", { universityId });
  const nationalIdHash = hashNationalId(nationalId);
  const existing = await tx.person.findUnique({ where: { nationalIdHash } });

  if (existing && existing.deletedAt === null) {
    if (existing.universityId !== universityId) {
      log.warn("findOrCreatePerson", "national ID owned by another university", { universityId });
      throw new UserFacingError("เลขประจำตัวประชาชนนี้ถูกลงทะเบียนในระบบแล้ว กรุณาติดต่อตัวแทนมหาวิทยาลัยหรือผู้ดูแลระบบ");
    }
    log.end("findOrCreatePerson", { personId: existing.id, reused: true });
    return { person: existing, reused: true };
  }

  if (existing) {
    const person = await tx.person.update({
      where: { id: existing.id },
      data: { ...fields, ...piiFields(nationalId), universityId, deletedAt: null, photoDocumentId: null },
    });
    log.end("findOrCreatePerson", { personId: person.id, restored: true });
    return { person, reused: false };
  }

  const person = await tx.person.create({ data: { ...fields, ...piiFields(nationalId), universityId } });
  log.end("findOrCreatePerson", { personId: person.id, created: true });
  return { person, reused: false };
}

/** Blocks edits to a person that already has an approved registration or official role. */
export async function assertPersonEditable(tx: Prisma.TransactionClient, personId: string): Promise<void> {
  log.start("assertPersonEditable", { personId });
  const [approvedRegs, approvedRoles] = await Promise.all([
    tx.athleteRegistration.count({ where: { personId, deletedAt: null, status: "APPROVED" } }),
    tx.teamOfficial.count({ where: { personId, deletedAt: null, status: "APPROVED" } }),
  ]);
  if (approvedRegs + approvedRoles > 0) {
    throw new UserFacingError("ข้อมูลบุคคลนี้ได้รับการอนุมัติแล้ว หากต้องการแก้ไขกรุณาติดต่อผู้ดูแลระบบ");
  }
  log.end("assertPersonEditable", { editable: true });
}

/** Updates personal data. `nationalId` undefined keeps the current value. */
export async function updatePersonFields(
  tx: Prisma.TransactionClient,
  universityId: string,
  personId: string,
  nationalId: string | undefined,
  fields: PersonFields,
): Promise<Person> {
  log.start("updatePersonFields", { universityId, personId, changeNationalId: Boolean(nationalId) });
  let pii = {};
  if (nationalId) {
    const hash = hashNationalId(nationalId);
    const clash = await tx.person.findUnique({ where: { nationalIdHash: hash } });
    if (clash && clash.id !== personId) {
      if (clash.deletedAt === null) throw new UserFacingError("เลขประจำตัวประชาชนนี้มีอยู่ในระบบแล้ว");
      // A soft-deleted record holds the hash: free it (keeps history, releases the unique key).
      await tx.person.update({ where: { id: clash.id }, data: { nationalIdHash: `released:${clash.id}` } });
    }
    pii = piiFields(nationalId);
  }
  const result = await tx.person.updateMany({ where: { id: personId, universityId, deletedAt: null }, data: { ...fields, ...pii } });
  if (result.count !== 1) throw new UserFacingError("ไม่พบข้อมูลบุคคล");
  const person = await tx.person.findUniqueOrThrow({ where: { id: personId } });
  log.end("updatePersonFields", { personId });
  return person;
}

/** Soft-deletes a person when no active registration or official role remains. */
export async function softDeletePersonIfOrphan(tx: Prisma.TransactionClient, personId: string): Promise<boolean> {
  log.start("softDeletePersonIfOrphan", { personId });
  const [regs, roles] = await Promise.all([
    tx.athleteRegistration.count({ where: { personId, deletedAt: null } }),
    tx.teamOfficial.count({ where: { personId, deletedAt: null } }),
  ]);
  const orphan = regs + roles === 0;
  if (orphan) await tx.person.update({ where: { id: personId }, data: { deletedAt: new Date() } });
  log.end("softDeletePersonIfOrphan", { orphan });
  return orphan;
}

/**
 * Sets (or clears with null) the Google sign-in e-mail of a person in the caller's university.
 * Contact data, so allowed even after approval. One e-mail belongs to one person.
 */
export async function setPersonEmail(ctx: UniversityContext, personId: string, email: string | null): Promise<void> {
  log.start("setPersonEmail", { universityId: ctx.universityId, personId, email });
  const person = await prisma.person.findFirst({ where: { id: personId, universityId: ctx.universityId, deletedAt: null }, select: { id: true, email: true } });
  if (!person) throw new UserFacingError("ไม่พบข้อมูลบุคคล");
  if (email) {
    const owner = await prisma.person.findUnique({ where: { email }, select: { id: true } });
    if (owner && owner.id !== personId) throw new UserFacingError("อีเมลนี้ถูกใช้กับบุคคลอื่นในระบบแล้ว");
  }
  await prisma.person.update({ where: { id: personId }, data: { email } });
  // A changed e-mail ends sessions signed in with the old one.
  if (person.email !== email) await prisma.session.deleteMany({ where: { user: { personId } } });
  await writeAudit({ userId: ctx.user.id, universityId: ctx.universityId, action: "PERSON_LOGIN_EMAIL_SET", entityType: "Person", entityId: personId, details: { from: person.email, to: email } });
  log.end("setPersonEmail", { personId });
}
