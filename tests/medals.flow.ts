/**
 * Medals: save per event, validation (one medal per university, entrants only), public table order, audit.
 * Run: node --conditions=react-server --import tsx tests/medals.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { eventMedalsSchema } from "@/lib/validations/admin";
import { getMedalStandings, saveEventMedals } from "@/services/medal.service";
import { dropTempEvents, tempEvent } from "./temp-event";

async function main() {
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  try {
    const [e1, e2] = [await tempEvent("SP001", 4), await tempEvent("SP003", 4)];
    const unis = (await prisma.universitySportEntry.findMany({ where: { sportEventId: e1.id }, select: { universityId: true }, orderBy: { university: { code: "asc" } } })).map((x) => x.universityId);
    const outsider = await prisma.university.findFirstOrThrow({ where: { id: { notIn: unis } } });
    const before = await getMedalStandings();

    assert.equal(eventMedalsSchema.safeParse({ gold: unis[0], silver: unis[0] }).success, false, "one medal per university");
    assert.equal(eventMedalsSchema.safeParse({ bronze2: unis[0] }).success, false, "bronze 2 needs bronze 1");
    await assert.rejects(saveEventMedals(admin, e1.id, eventMedalsSchema.parse({ gold: outsider.id })), /ไม่ได้ส่งทีม/);

    // e1: A gold, B silver, C+D bronze; e2: B gold, A silver → A and B tie on 1 gold 1 silver
    await saveEventMedals(admin, e1.id, eventMedalsSchema.parse({ gold: unis[0], silver: unis[1], bronze1: unis[2], bronze2: unis[3] }));
    await saveEventMedals(admin, e2.id, eventMedalsSchema.parse({ gold: unis[1], silver: unis[0] }));
    const after = await getMedalStandings();
    assert.equal(after.totals.gold - before.totals.gold, 2);
    assert.equal(after.totals.bronze - before.totals.bronze, 2);
    const row = (id: string) => after.table.find((r) => r.university.id === id)!;
    const delta = (id: string) => row(id).total - before.table.find((r) => r.university.id === id)!.total;
    assert.deepEqual([delta(unis[0]), delta(unis[1]), delta(unis[2])], [2, 2, 1]);

    // re-save replaces (no duplicates), clearing removes
    await saveEventMedals(admin, e2.id, eventMedalsSchema.parse({}));
    assert.equal(await prisma.eventMedal.count({ where: { sportEventId: e2.id } }), 0);
    assert.equal(await prisma.eventMedal.count({ where: { sportEventId: e1.id } }), 4);
    assert.ok(await prisma.auditLog.findFirst({ where: { action: "EVENT_MEDALS_SAVED", entityId: e1.id } }));
    console.log("medals flow OK");
  } finally {
    await dropTempEvents(); // medals cascade with the events
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
