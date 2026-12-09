import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { getRequestMeta } from "@/lib/request";
import type { Prisma } from "@/generated/prisma/client";

const log = createLogger("Audit");

export interface AuditInput {
  userId?: string | null;
  universityId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Prisma.InputJsonValue;
}

/** Writes an audit entry. Never throws — auditing must not break the user's action. */
export async function writeAudit(input: AuditInput, tx?: Prisma.TransactionClient): Promise<void> {
  log.start("writeAudit", { action: input.action, entityType: input.entityType, entityId: input.entityId });
  try {
    const meta = await getRequestMeta().catch(() => ({ ipAddress: "unknown" }));
    const client = tx ?? prisma;
    await client.auditLog.create({
      data: {
        userId: input.userId ?? null,
        universityId: input.universityId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        details: input.details,
        ipAddress: meta.ipAddress,
      },
    });
    log.end("writeAudit");
  } catch (error) {
    log.error("writeAudit", "failed to write audit log", { error, input });
  }
}
