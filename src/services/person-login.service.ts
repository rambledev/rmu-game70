import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";

const log = createLogger("PersonLoginService");

/**
 * Role of a person from what the university registered:
 * team manager (any non-rejected TEAM_MANAGER role) > athlete (any active registration) > none.
 */
export async function personRole(personId: string): Promise<"TEAM_MANAGER" | "ATHLETE" | null> {
  const [manager, athlete] = await Promise.all([
    prisma.teamOfficial.count({ where: { personId, position: "TEAM_MANAGER", deletedAt: null, status: { not: "REJECTED" } } }),
    prisma.athleteRegistration.count({ where: { personId, deletedAt: null, status: { not: "REJECTED" } } }),
  ]);
  return manager > 0 ? "TEAM_MANAGER" : athlete > 0 ? "ATHLETE" : null;
}

/**
 * Sign-in for athletes / team managers after Google has verified the e-mail.
 * Finds the person registered with that e-mail, creates or refreshes their account
 * (role re-evaluated every time) and returns the user id for the session.
 */
export async function accountForVerifiedEmail(rawEmail: string): Promise<{ userId: string; role: "TEAM_MANAGER" | "ATHLETE" }> {
  const email = rawEmail.trim().toLowerCase();
  log.start("accountForVerifiedEmail", { email });
  return accountFor({ email }, "LOGIN_GOOGLE");
}

/** QUICK_LOGIN mode only (caller checks): sign in as a person without Google. */
export async function accountForPersonId(personId: string): Promise<{ userId: string; role: "TEAM_MANAGER" | "ATHLETE" }> {
  log.start("accountForPersonId", { personId });
  return accountFor({ id: personId }, "LOGIN_QUICK");
}

async function accountFor(match: { email: string } | { id: string }, auditAction: string): Promise<{ userId: string; role: "TEAM_MANAGER" | "ATHLETE" }> {
  const person = await prisma.person.findFirst({
    where: { ...match, deletedAt: null },
    select: { id: true, universityId: true, prefix: true, firstName: true, lastName: true, university: { select: { isActive: true, deletedAt: true } }, account: { select: { id: true, status: true, deletedAt: true } } },
  });
  if (!person || !person.university.isActive || person.university.deletedAt) {
    log.warn("accountFor", "no person", { match });
    throw new UserFacingError("ไม่พบอีเมลนี้ในระบบ กรุณาติดต่อตัวแทนมหาวิทยาลัยให้บันทึกอีเมล Google ของท่าน");
  }
  if (person.account && (person.account.status !== "ACTIVE" || person.account.deletedAt)) {
    log.warn("accountFor", "account suspended", { personId: person.id });
    throw new UserFacingError("บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ");
  }
  const role = await personRole(person.id);
  if (!role) {
    log.warn("accountFor", "person has no athlete/manager role", { personId: person.id });
    throw new UserFacingError("ยังไม่มีรายการลงทะเบียนที่ใช้งานได้ กรุณาติดต่อตัวแทนมหาวิทยาลัย");
  }
  const displayName = `${person.prefix}${person.firstName} ${person.lastName}`;
  const now = new Date();
  const user = person.account
    ? await prisma.user.update({ where: { id: person.account.id }, data: { role, displayName, universityId: person.universityId, lastLoginAt: now } })
    : await prisma.user.create({
        data: {
          username: `person:${person.id}`,
          // Google-only account: a random secret that is never revealed, so password login is impossible.
          passwordHash: `!google:${randomBytes(24).toString("hex")}`,
          displayName, role, universityId: person.universityId, personId: person.id,
          mustChangePassword: false, lastLoginAt: now, createdAt: now, updatedAt: now,
        },
      });
  await writeAudit({ userId: user.id, universityId: person.universityId, action: auditAction, entityType: "User", entityId: user.id, details: { role } });
  log.end("accountFor", { userId: user.id, role, auditAction });
  return { userId: user.id, role };
}
