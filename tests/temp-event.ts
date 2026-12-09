/**
 * Integration tests run against the dev DB, where every real event already has a programme.
 * They build on throw-away events instead: a copy of the sport's first event with every
 * active university entered and APPROVED. dropTempEvents() removes them again.
 */
import { prisma } from "@/lib/prisma";

const created: string[] = [];

export async function tempEvent(sportCode: string, teams = 11) {
  const base = await prisma.sportEvent.findFirstOrThrow({ where: { deletedAt: null, sport: { code: sportCode } }, orderBy: { sortOrder: "asc" } });
  const unis = await prisma.university.findMany({ where: { isActive: true, deletedAt: null }, orderBy: { code: "asc" }, take: teams, select: { id: true } });
  const ev = await prisma.sportEvent.create({
    data: {
      sportId: base.sportId, code: `T${Date.now().toString(36)}${created.length}`, nameTh: `ทดสอบ ${base.nameTh}`,
      gender: base.gender, format: base.format, scoringType: base.scoringType, minAthletes: base.minAthletes, maxAthletes: base.maxAthletes, isOpen: false, sortOrder: 9999,
      entries: { create: unis.map((u) => ({ universityId: u.id, status: "APPROVED" as const })) },
    },
  });
  created.push(ev.id);
  return ev;
}

export async function dropTempEvents() {
  if (created.length === 0) return;
  await prisma.competition.deleteMany({ where: { sportEventId: { in: created } } });
  await prisma.livescoreAssignment.deleteMany({ where: { sportEventId: { in: created } } });
  await prisma.universitySportEntry.deleteMany({ where: { sportEventId: { in: created } } });
  await prisma.sportEvent.deleteMany({ where: { id: { in: created } } });
  created.length = 0;
}
