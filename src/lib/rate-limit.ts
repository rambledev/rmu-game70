import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";

const log = createLogger("RateLimit");

const WINDOW_MS = 15 * 60 * 1000;
const PUBLIC_FORM_KEY = "~self-register";
const MAX_FAILURES_PER_USERNAME = 5;
const MAX_ATTEMPTS_PER_IP = 30;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMinutes: number;
}

/**
 * DB-backed sliding window for the login form (works across app instances).
 * - max 5 failed attempts per username / 15 min
 * - max 30 attempts of any kind per IP / 15 min
 */
export async function checkLoginRateLimit(username: string, ipAddress: string): Promise<RateLimitResult> {
  log.start("checkLoginRateLimit", { username, ipAddress });
  const since = new Date(Date.now() - WINDOW_MS);
  const [userFailures, ipAttempts] = await Promise.all([
    prisma.loginAttempt.count({ where: { username, success: false, createdAt: { gte: since } } }),
    prisma.loginAttempt.count({ where: { ipAddress, username: { not: PUBLIC_FORM_KEY }, createdAt: { gte: since } } }),
  ]);
  const allowed = userFailures < MAX_FAILURES_PER_USERNAME && ipAttempts < MAX_ATTEMPTS_PER_IP;
  const result = { allowed, retryAfterMinutes: allowed ? 0 : 15 };
  log.end("checkLoginRateLimit", { userFailures, ipAttempts, allowed });
  return result;
}

export async function recordLoginAttempt(username: string, ipAddress: string, success: boolean): Promise<void> {
  log.start("recordLoginAttempt", { username, ipAddress, success });
  await prisma.loginAttempt.create({ data: { username, ipAddress, success } });
  // Opportunistic cleanup of old rows (keeps the table small).
  if (Math.random() < 0.05) {
    await prisma.loginAttempt
      .deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } })
      .catch((error) => log.error("recordLoginAttempt", "cleanup failed", { error }));
  }
  log.end("recordLoginAttempt");
}

const MAX_PUBLIC_SUBMITS_PER_IP = 10;

/**
 * Throttles the public self-registration form: max 10 submissions per IP / 15 min.
 * shortcut: reuses the LoginAttempt table with a reserved username key; give it its own table if more public forms appear.
 */
export async function consumePublicFormQuota(ipAddress: string): Promise<boolean> {
  log.start("consumePublicFormQuota", { ipAddress });
  const since = new Date(Date.now() - WINDOW_MS);
  const used = await prisma.loginAttempt.count({ where: { username: PUBLIC_FORM_KEY, ipAddress, createdAt: { gte: since } } });
  const allowed = used < MAX_PUBLIC_SUBMITS_PER_IP;
  if (allowed) await prisma.loginAttempt.create({ data: { username: PUBLIC_FORM_KEY, ipAddress, success: true } });
  log.end("consumePublicFormQuota", { used, allowed });
  return allowed;
}
