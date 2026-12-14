"use server";

import { redirect } from "next/navigation";
import { createLogger } from "@/lib/logger";
import { loginSchema, changePasswordSchema } from "@/lib/validations/auth";
import { fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { createSession, destroySession, getSessionUser, homePathFor, isQuickLoginEnabled, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRequestMeta } from "@/lib/request";
import { writeAudit } from "@/lib/audit";
import { changePassword, login } from "@/services/auth.service";
import { accountForPersonId } from "@/services/person-login.service";

const log = createLogger("AuthActions");

export async function loginAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  log.start("loginAction", { username: formData.get("username") });
  const parsed = loginSchema.safeParse({
    username: formData.get("username") ?? "",
    password: formData.get("password") ?? "",
    remember: formData.get("remember") ?? undefined,
  });
  if (!parsed.success) return fromZodError(parsed.error, "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน");

  let destination: string;
  try {
    const { ipAddress } = await getRequestMeta();
    const result = await login(parsed.data.username, parsed.data.password, parsed.data.remember === "on", ipAddress);
    destination = result.mustChangePassword ? "/backend/change-password" : homePathFor(result);
    log.end("loginAction", { destination });
  } catch (error) {
    rethrowIfNextError(error);
    log.error("loginAction", "login failed", { error, username: parsed.data.username });
    return toActionError(error);
  }
  redirect(destination);
}

/** One-click login by account, or as an athlete / team manager by person (QUICK_LOGIN mode only). */
export async function quickLoginAction(formData: FormData): Promise<void> {
  const username = String(formData.get("username") ?? "");
  const personId = String(formData.get("personId") ?? "");
  log.start("quickLoginAction", { username, personId });
  if (!isQuickLoginEnabled()) {
    log.warn("quickLoginAction", "called while QUICK_LOGIN is disabled", { username, personId });
    redirect("/backend/login");
  }
  if (personId) {
    let destination = "/backend/login?google=norole";
    try {
      const { userId, role } = await accountForPersonId(personId);
      await createSession(userId, false);
      destination = homePathFor({ role });
    } catch (error) {
      rethrowIfNextError(error);
      log.error("quickLoginAction", "person login failed", { error, personId });
    }
    log.end("quickLoginAction", { personId, destination });
    redirect(destination);
  }
  const user = await prisma.user.findFirst({ where: { username, status: "ACTIVE", deletedAt: null } });
  if (!user) {
    log.warn("quickLoginAction", "account not found or inactive", { username });
    redirect("/backend/login");
  }
  await createSession(user.id, false);
  await writeAudit({ userId: user.id, universityId: user.universityId, action: "LOGIN_QUICK", entityType: "User", entityId: user.id });
  log.end("quickLoginAction", { userId: user.id, role: user.role });
  redirect(homePathFor(user));
}

export async function logoutAction(): Promise<void> {
  log.start("logoutAction");
  const user = await getSessionUser();
  await destroySession();
  if (user) await writeAudit({ userId: user.id, universityId: user.universityId, action: "LOGOUT", entityType: "User", entityId: user.id });
  log.end("logoutAction", { userId: user?.id });
  redirect("/backend/login");
}

export async function changePasswordAction(_prev: unknown, formData: FormData): Promise<ActionResult<{ redirectTo: string }>> {
  log.start("changePasswordAction");
  const user = await requireUser({ allowPasswordChange: true });
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword") ?? "",
    newPassword: formData.get("newPassword") ?? "",
    confirmPassword: formData.get("confirmPassword") ?? "",
  });
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    await changePassword(user.id, user.sessionId, parsed.data.currentPassword, parsed.data.newPassword);
    log.end("changePasswordAction", { userId: user.id });
    return ok("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว", { redirectTo: homePathFor(user) });
  } catch (error) {
    rethrowIfNextError(error);
    log.error("changePasswordAction", "failed", { error, userId: user.id });
    return toActionError(error);
  }
}
