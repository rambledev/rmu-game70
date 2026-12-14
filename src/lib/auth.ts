import "server-only";
import { createHmac } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { generateToken } from "@/lib/crypto";
import { getEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { getRequestMeta } from "@/lib/request";
import type { Role } from "@/generated/prisma/enums";

const log = createLogger("Auth");

export const SESSION_COOKIE = "tg_session";
const SHORT_SESSION_MS = 12 * 60 * 60 * 1000; // 12 hours
const LONG_SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (Remember me)
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * shortcut: QUICK_LOGIN=true replaces the password form with one-click role buttons
 * and skips the forced first-login password change. Dev/demo only — must be off in production.
 */
export function isQuickLoginEnabled(): boolean {
  return process.env.QUICK_LOGIN === "true";
}

export interface SessionUser {
  sessionId: string;
  id: string;
  username: string;
  displayName: string;
  role: Role;
  universityId: string | null;
  universityName: string | null;
  universityCode: string | null;
  mustChangePassword: boolean;
  /** ATHLETE / TEAM_MANAGER: the person this account belongs to */
  personId: string | null;
}

/** Athlete / team manager context: personId and universityId come only from the session. */
export interface PersonContext {
  user: SessionUser;
  personId: string;
  universityId: string;
}

export interface UniversityContext {
  user: SessionUser;
  universityId: string;
}

/** Session tokens are stored as HMAC-SHA256 digests keyed by SESSION_SECRET. */
function hashToken(token: string): string {
  return createHmac("sha256", getEnv().SESSION_SECRET).update(token).digest("hex");
}

function cookieSecure(): boolean {
  const env = getEnv();
  if (env.COOKIE_SECURE) return env.COOKIE_SECURE === "true";
  return env.NODE_ENV === "production";
}

export async function createSession(userId: string, remember: boolean): Promise<void> {
  log.start("createSession", { userId, remember });
  const token = generateToken();
  const meta = await getRequestMeta();
  const ttl = remember ? LONG_SESSION_MS : SHORT_SESSION_MS;
  const expiresAt = new Date(Date.now() + ttl);
  await prisma.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt, ipAddress: meta.ipAddress, userAgent: meta.userAgent },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
    // Without "remember me" the cookie is a browser-session cookie.
    ...(remember ? { expires: expiresAt } : {}),
  });
  log.end("createSession", { userId, expiresAt });
}

export async function destroySession(): Promise<void> {
  log.start("destroySession");
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(SESSION_COOKIE);
  log.end("destroySession");
}

/** Revokes every session of a user (password reset / suspension). */
export async function revokeUserSessions(userId: string, exceptSessionId?: string): Promise<number> {
  log.start("revokeUserSessions", { userId, exceptSessionId });
  const result = await prisma.session.deleteMany({
    where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
  });
  log.end("revokeUserSessions", { count: result.count });
  return result.count;
}

/** Resolves the current user from the session cookie. Memoised per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  log.start("getSessionUser");
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 128) {
    log.end("getSessionUser", { result: "no-cookie" });
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { university: true } } },
  });

  if (!session || session.expiresAt.getTime() < Date.now()) {
    if (session) await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    log.end("getSessionUser", { result: "expired-or-missing" });
    return null;
  }

  const { user } = session;
  const universityInactive = user.university !== null && (!user.university.isActive || user.university.deletedAt !== null);
  if (user.status !== "ACTIVE" || user.deletedAt || universityInactive) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    log.warn("getSessionUser", "inactive account session rejected", { userId: user.id });
    return null;
  }

  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
  }

  const result: SessionUser = {
    sessionId: session.id,
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    universityId: user.universityId,
    universityName: user.university?.nameTh ?? null,
    universityCode: user.university?.code ?? null,
    mustChangePassword: user.mustChangePassword,
    personId: user.personId,
  };
  log.end("getSessionUser", { userId: result.id, role: result.role });
  return result;
});

export function isAdminRole(role: Role): boolean {
  return role === "ADMIN";
}

export function isUniversityRole(role: Role): boolean {
  return role === "UNIVERSITY_ADMIN" || role === "UNIVERSITY_STAFF";
}

export function homePathFor(user: Pick<SessionUser, "role">): string {
  if (isAdminRole(user.role)) return "/backend/admin";
  if (user.role === "RESULT_EDITOR") return "/backend/results";
  if (user.role === "ATHLETE") return "/backend/me";
  if (user.role === "TEAM_MANAGER") return "/backend/team";
  return user.role === "LIVESCORE" ? "/backend/livescore" : "/backend/dashboard";
}

/** Requires any signed-in user. Forces the first-login password change. */
export async function requireUser(options: { allowPasswordChange?: boolean } = {}): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/backend/login");
  if (user.mustChangePassword && !options.allowPasswordChange && !isQuickLoginEnabled()) redirect("/backend/change-password");
  return user;
}

/** Requires a System Administrator. University accounts are sent to their own dashboard. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (!isAdminRole(user.role)) {
    log.warn("requireAdmin", "non-admin attempted admin access", { userId: user.id, role: user.role });
    redirect(homePathFor(user));
  }
  return user;
}

/**
 * Requires a university account. The returned universityId comes ONLY from the
 * server-side session and must be used to scope every university query.
 */
export async function requireUniversity(): Promise<UniversityContext> {
  const user = await requireUser();
  if (!isUniversityRole(user.role) || !user.universityId) {
    log.warn("requireUniversity", "non-university attempted university access", { userId: user.id, role: user.role });
    redirect(isUniversityRole(user.role) ? "/backend/login" : homePathFor(user));
  }
  return { user, universityId: user.universityId };
}

/** Requires Match Result staff: a RESULT_EDITOR (create/edit/submit) or an admin (also approve/publish). */
export async function requireResultStaff(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "RESULT_EDITOR" && !isAdminRole(user.role)) {
    log.warn("requireResultStaff", "non-result-staff attempted access", { userId: user.id, role: user.role });
    redirect(homePathFor(user));
  }
  return user;
}

/** Requires an athlete / team manager account (signed in with Google) of the given role. */
export async function requirePerson(role: "ATHLETE" | "TEAM_MANAGER"): Promise<PersonContext> {
  const user = await requireUser();
  if (user.role !== role || !user.personId || !user.universityId) {
    log.warn("requirePerson", "wrong role for person area", { userId: user.id, role: user.role, wanted: role });
    redirect(homePathFor(user));
  }
  return { user, personId: user.personId, universityId: user.universityId };
}

/** Requires a score recorder: a LIVESCORE account (limited to its assigned events) or an admin (all events). */
export async function requireScorer(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "LIVESCORE" && !isAdminRole(user.role)) {
    log.warn("requireScorer", "non-scorer attempted livescore access", { userId: user.id, role: user.role });
    redirect(homePathFor(user));
  }
  return user;
}
