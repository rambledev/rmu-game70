import "server-only";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import type { SessionUser } from "@/lib/auth";
import type { coordinatorSchema } from "@/lib/validations/admin";

const log = createLogger("CoordinatorService");

/** Every active university with its coordinator e-mails (for the admin page and the select). */
export async function listCoordinators() {
  log.start("listCoordinators");
  const rows = await prisma.university.findMany({
    where: { deletedAt: null },
    orderBy: { code: "asc" },
    select: { id: true, code: true, shortName: true, nameTh: true, isActive: true, coordinators: { orderBy: { createdAt: "asc" }, select: { id: true, email: true, createdAt: true } } },
  });
  log.end("listCoordinators", { universities: rows.length, coordinators: rows.reduce((n, u) => n + u.coordinators.length, 0) });
  return rows;
}

export async function addCoordinator(admin: SessionUser, input: z.infer<typeof coordinatorSchema>) {
  log.start("addCoordinator", input);
  const uni = await prisma.university.findFirst({ where: { id: input.universityId, deletedAt: null }, select: { id: true, nameTh: true } });
  if (!uni) throw new UserFacingError("ไม่พบมหาวิทยาลัย");
  const taken = await prisma.universityCoordinator.findUnique({ where: { email: input.email }, select: { university: { select: { nameTh: true } } } });
  if (taken) throw new UserFacingError(`อีเมลนี้เป็นผู้ประสานงานของ${taken.university.nameTh}อยู่แล้ว`);
  const now = new Date();
  const row = await prisma.universityCoordinator.create({ data: { universityId: uni.id, email: input.email, createdAt: now, updatedAt: now }, select: { id: true } });
  await writeAudit({ userId: admin.id, action: "COORDINATOR_ADDED", entityType: "University", entityId: uni.id, details: { email: input.email } });
  log.end("addCoordinator", { id: row.id });
  return row;
}

export async function removeCoordinator(admin: SessionUser, id: string) {
  log.start("removeCoordinator", { id });
  const row = await prisma.universityCoordinator.findUnique({ where: { id }, select: { email: true, universityId: true } });
  if (!row) throw new UserFacingError("ไม่พบผู้ประสานงาน");
  await prisma.universityCoordinator.delete({ where: { id } });
  await writeAudit({ userId: admin.id, action: "COORDINATOR_REMOVED", entityType: "University", entityId: row.universityId, details: { email: row.email } });
  log.end("removeCoordinator", { id });
}
