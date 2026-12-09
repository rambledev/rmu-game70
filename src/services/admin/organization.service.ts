import "server-only";
import { TEAM_OFFICIAL, TEAM_REG } from "@/lib/registration-filters";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { generatePassword } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { revokeUserSessions, type SessionUser } from "@/lib/auth";
import type { createUserSchema, universitySchema } from "@/lib/validations/admin";

const log = createLogger("AdminOrganizationService");

// ─────────────── Universities ───────────────

export async function listUniversities() {
  log.start("listUniversities");
  const rows = await prisma.university.findMany({
    where: { deletedAt: null },
    orderBy: { code: "asc" },
    include: {
      _count: { select: { entries: { where: { deletedAt: null } }, registrations: { where: TEAM_REG }, officials: { where: TEAM_OFFICIAL }, users: { where: { deletedAt: null } } } },
    },
  });
  log.end("listUniversities", { count: rows.length });
  return rows;
}

export async function getUniversity(id: string) {
  log.start("getUniversity", { id });
  const row = await prisma.university.findFirst({ where: { id, deletedAt: null } });
  log.end("getUniversity", { found: Boolean(row) });
  return row;
}

export async function saveUniversity(admin: SessionUser, id: string | null, input: z.infer<typeof universitySchema>) {
  log.start("saveUniversity", { id, code: input.code });
  const clash = await prisma.university.findFirst({ where: { code: input.code, ...(id ? { id: { not: id } } : {}) } });
  if (clash) throw new UserFacingError("รหัสมหาวิทยาลัยนี้มีอยู่แล้ว");
  const row = id
    ? await prisma.university.update({ where: { id }, data: input })
    : await prisma.university.create({ data: input });
  await writeAudit({ userId: admin.id, action: id ? "UNIVERSITY_UPDATED" : "UNIVERSITY_CREATED", entityType: "University", entityId: row.id, details: { code: row.code } });
  log.end("saveUniversity", { id: row.id });
  return row;
}

export async function toggleUniversityActive(admin: SessionUser, id: string) {
  log.start("toggleUniversityActive", { id });
  const uni = await prisma.university.findFirst({ where: { id, deletedAt: null } });
  if (!uni) throw new UserFacingError("ไม่พบมหาวิทยาลัย");
  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.university.update({ where: { id }, data: { isActive: !uni.isActive } });
    if (!u.isActive) await tx.session.deleteMany({ where: { user: { universityId: id } } });
    return u;
  });
  await writeAudit({ userId: admin.id, action: updated.isActive ? "UNIVERSITY_ACTIVATED" : "UNIVERSITY_DEACTIVATED", entityType: "University", entityId: id });
  log.end("toggleUniversityActive", { isActive: updated.isActive });
  return updated.isActive;
}

// ─────────────── Users ───────────────

export async function listUsers(filter: { q?: string; university?: string }) {
  log.start("listUsers", filter);
  const rows = await prisma.user.findMany({
    where: {
      deletedAt: null,
      ...(filter.university ? { universityId: filter.university } : {}),
      ...(filter.q
        ? { OR: [{ username: { contains: filter.q, mode: "insensitive" } }, { displayName: { contains: filter.q, mode: "insensitive" } }] }
        : {}),
    },
    orderBy: [{ role: "asc" }, { university: { code: "asc" } }, { username: "asc" }],
    select: {
      id: true, username: true, displayName: true, role: true, status: true, mustChangePassword: true, lastLoginAt: true, lockedUntil: true, createdAt: true,
      university: { select: { id: true, code: true, nameTh: true } },
      _count: { select: { livescoreEvents: true } },
    },
  });
  const now = Date.now();
  const result = rows.map((r) => ({ ...r, isLocked: Boolean(r.lockedUntil && r.lockedUntil.getTime() > now) }));
  log.end("listUsers", { count: result.length });
  return result;
}

/** Creates an account with a random initial password that is returned ONCE to the admin. */
export async function createUser(admin: SessionUser, input: z.infer<typeof createUserSchema>) {
  log.start("createUser", { username: input.username, role: input.role });
  if (await prisma.user.findUnique({ where: { username: input.username } })) throw new UserFacingError("ชื่อผู้ใช้นี้มีอยู่แล้ว");
  if (input.universityId && !(await prisma.university.findFirst({ where: { id: input.universityId, deletedAt: null } }))) {
    throw new UserFacingError("ไม่พบมหาวิทยาลัยที่เลือก");
  }
  const password = generatePassword(14);
  const user = await prisma.user.create({
    data: {
      username: input.username,
      displayName: input.displayName,
      role: input.role,
      universityId: ["ADMIN", "LIVESCORE", "RESULT_EDITOR"].includes(input.role) ? null : input.universityId,
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
    },
  });
  await writeAudit({ userId: admin.id, universityId: user.universityId, action: "USER_CREATED", entityType: "User", entityId: user.id, details: { username: user.username, role: user.role } });
  log.end("createUser", { userId: user.id });
  return { username: user.username, password };
}

export async function resetUserPassword(admin: SessionUser, userId: string) {
  log.start("resetUserPassword", { userId });
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!user) throw new UserFacingError("ไม่พบบัญชีผู้ใช้");
  const password = generatePassword(14);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLoginCount: 0, lockedUntil: null },
  });
  await revokeUserSessions(userId);
  await writeAudit({ userId: admin.id, universityId: user.universityId, action: "USER_PASSWORD_RESET", entityType: "User", entityId: userId });
  log.end("resetUserPassword", { userId });
  return { username: user.username, password };
}

export async function toggleUserStatus(admin: SessionUser, userId: string) {
  log.start("toggleUserStatus", { userId });
  if (userId === admin.id) throw new UserFacingError("ไม่สามารถระงับบัญชีของตนเองได้");
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!user) throw new UserFacingError("ไม่พบบัญชีผู้ใช้");
  const status = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
  await prisma.user.update({ where: { id: userId }, data: { status, failedLoginCount: 0, lockedUntil: null } });
  if (status === "SUSPENDED") await revokeUserSessions(userId);
  await writeAudit({ userId: admin.id, universityId: user.universityId, action: status === "ACTIVE" ? "USER_ACTIVATED" : "USER_SUSPENDED", entityType: "User", entityId: userId });
  log.end("toggleUserStatus", { status });
  return status;
}
