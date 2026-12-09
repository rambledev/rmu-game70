import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { getDummyHash, hashPassword, verifyPassword } from "@/lib/password";
import { checkLoginRateLimit, recordLoginAttempt } from "@/lib/rate-limit";
import { createSession, revokeUserSessions } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import type { Role } from "@/generated/prisma/enums";

const log = createLogger("AuthService");

const ACCOUNT_LOCK_THRESHOLD = 10;
const ACCOUNT_LOCK_MS = 15 * 60 * 1000;
const INVALID_CREDENTIALS = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";

export interface LoginResult {
  role: Role;
  mustChangePassword: boolean;
}

export async function login(username: string, password: string, remember: boolean, ipAddress: string): Promise<LoginResult> {
  log.start("login", { username, ipAddress, remember });

  const limit = await checkLoginRateLimit(username, ipAddress);
  if (!limit.allowed) {
    log.warn("login", "rate limited", { username, ipAddress });
    throw new UserFacingError(`มีการพยายามเข้าสู่ระบบหลายครั้งเกินไป กรุณารอประมาณ ${limit.retryAfterMinutes} นาทีแล้วลองใหม่`);
  }

  const user = await prisma.user.findUnique({ where: { username }, include: { university: true } });

  // Always run a hash verification to avoid username enumeration by timing.
  const valid = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), password);

  if (!user || user.deletedAt) {
    await recordLoginAttempt(username, ipAddress, false);
    log.end("login", { result: "unknown-user" });
    throw new UserFacingError(INVALID_CREDENTIALS);
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    await recordLoginAttempt(username, ipAddress, false);
    log.end("login", { result: "locked", userId: user.id });
    throw new UserFacingError("บัญชีถูกล็อกชั่วคราวเนื่องจากกรอกรหัสผ่านผิดหลายครั้ง กรุณาลองใหม่ภายหลัง");
  }

  if (!valid) {
    const failed = user.failedLoginCount + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: failed,
        lockedUntil: failed >= ACCOUNT_LOCK_THRESHOLD ? new Date(Date.now() + ACCOUNT_LOCK_MS) : null,
      },
    });
    await recordLoginAttempt(username, ipAddress, false);
    await writeAudit({ userId: user.id, universityId: user.universityId, action: "LOGIN_FAILED", entityType: "User", entityId: user.id });
    log.end("login", { result: "bad-password", userId: user.id, failed });
    throw new UserFacingError(INVALID_CREDENTIALS);
  }

  if (user.status !== "ACTIVE") {
    await recordLoginAttempt(username, ipAddress, false);
    log.end("login", { result: "suspended", userId: user.id });
    throw new UserFacingError("บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ");
  }

  if (user.university && (!user.university.isActive || user.university.deletedAt)) {
    await recordLoginAttempt(username, ipAddress, false);
    log.end("login", { result: "university-inactive", userId: user.id });
    throw new UserFacingError("มหาวิทยาลัยนี้ยังไม่เปิดใช้งานในระบบ กรุณาติดต่อผู้ดูแลระบบ");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await recordLoginAttempt(username, ipAddress, true);
  await createSession(user.id, remember);
  await writeAudit({ userId: user.id, universityId: user.universityId, action: "LOGIN", entityType: "User", entityId: user.id });

  const result = { role: user.role, mustChangePassword: user.mustChangePassword };
  log.end("login", { userId: user.id, ...result });
  return result;
}

export async function changePassword(userId: string, sessionId: string, currentPassword: string, newPassword: string): Promise<void> {
  log.start("changePassword", { userId });
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new UserFacingError("ไม่พบบัญชีผู้ใช้");

  if (!(await verifyPassword(user.passwordHash, currentPassword))) {
    log.end("changePassword", { result: "wrong-current" });
    throw new UserFacingError("รหัสผ่านปัจจุบันไม่ถูกต้อง");
  }
  if (newPassword.toLowerCase().includes(user.username.toLowerCase())) {
    throw new UserFacingError("รหัสผ่านใหม่ต้องไม่มีชื่อผู้ใช้เป็นส่วนประกอบ");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false, passwordChangedAt: new Date() },
  });
  // Sign out every other device.
  await revokeUserSessions(userId, sessionId);
  await writeAudit({ userId, universityId: user.universityId, action: "PASSWORD_CHANGED", entityType: "User", entityId: userId });
  log.end("changePassword", { userId });
}
