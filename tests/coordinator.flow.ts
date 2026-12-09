/**
 * Integration self-check of university coordinators against the dev DB.
 * Run: node --conditions=react-server --import tsx tests/coordinator.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { coordinatorSchema } from "@/lib/validations/admin";
import { addCoordinator, listCoordinators, removeCoordinator } from "@/services/admin/coordinator.service";

async function main() {
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  const [u1, u2] = await prisma.university.findMany({ where: { deletedAt: null }, take: 2, orderBy: { code: "asc" } });
  const email = `flow-${Date.now()}@gmail.com`;
  try {
    const parsed = coordinatorSchema.parse({ universityId: u1.id, email: `  ${email.toUpperCase()} ` });
    assert.equal(parsed.email, email, "trimmed + lower-cased");
    assert.equal(coordinatorSchema.safeParse({ universityId: u1.id, email: "not-an-email" }).success, false);
    assert.equal(coordinatorSchema.safeParse({ universityId: "", email }).success, false, "university required");

    const row = await addCoordinator(admin, parsed);
    assert.ok((await listCoordinators()).find((u) => u.id === u1.id)!.coordinators.some((c) => c.email === email));
    await assert.rejects(addCoordinator(admin, { universityId: u2.id, email }), /เป็นผู้ประสานงานของ/, "one e-mail, one university");
    await removeCoordinator(admin, row.id);
    assert.equal(await prisma.universityCoordinator.count({ where: { email } }), 0);
    await assert.rejects(removeCoordinator(admin, row.id), /ไม่พบผู้ประสานงาน/);
    console.log("coordinator flow OK");
  } finally {
    await prisma.universityCoordinator.deleteMany({ where: { email } });
    await prisma.auditLog.deleteMany({ where: { action: { in: ["COORDINATOR_ADDED", "COORDINATOR_REMOVED"] }, details: { path: ["email"], equals: email } } });
    await prisma.$disconnect();
  }
}
main();
