import "server-only";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { medalTable } from "@/lib/medals";
import type { SessionUser } from "@/lib/auth";
import type { eventMedalsSchema } from "@/lib/validations/admin";

const log = createLogger("MedalService");
const UNI = { id: true, code: true, shortName: true, nameTh: true } as const;

export async function listMedalSports() {
  log.start("listMedalSports");
  const rows = await prisma.sport.findMany({
    where: { deletedAt: null, events: { some: { deletedAt: null } } },
    orderBy: { sortOrder: "asc" },
    select: { id: true, nameTh: true, events: { where: { deletedAt: null }, select: { _count: { select: { medals: true } } } } },
  });
  log.end("listMedalSports", { count: rows.length });
  return rows.map((s) => ({ id: s.id, nameTh: s.nameTh, events: s.events.length, awarded: s.events.filter((e) => e._count.medals > 0).length }));
}

/** Events of a sport with the universities that may receive medals (approved entries) and current medals. */
export async function getMedalBoard(sportId: string) {
  log.start("getMedalBoard", { sportId });
  const events = await prisma.sportEvent.findMany({
    where: { deletedAt: null, sportId },
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    select: {
      id: true, nameTh: true,
      entries: { where: { status: "APPROVED", deletedAt: null }, orderBy: { university: { code: "asc" } }, select: { university: { select: UNI } } },
      medals: { select: { medal: true, position: true, universityId: true } },
    },
  });
  log.end("getMedalBoard", { events: events.length });
  return events;
}

export async function saveEventMedals(admin: SessionUser, eventId: string, input: z.infer<typeof eventMedalsSchema>) {
  log.start("saveEventMedals", { eventId, ...input });
  const ev = await prisma.sportEvent.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { id: true, entries: { where: { status: "APPROVED", deletedAt: null }, select: { universityId: true } }, medals: { select: { medal: true, position: true, universityId: true } } },
  });
  if (!ev) throw new UserFacingError("ไม่พบรายการแข่งขัน");
  const allowed = new Set(ev.entries.map((e) => e.universityId));
  type Slot = { medal: "GOLD" | "SILVER" | "BRONZE"; position: number; universityId: string | null };
  const slots: Slot[] = [
    { medal: "GOLD", position: 1, universityId: input.gold },
    { medal: "SILVER", position: 1, universityId: input.silver },
    { medal: "BRONZE", position: 1, universityId: input.bronze1 },
    { medal: "BRONZE", position: 2, universityId: input.bronze2 },
  ];
  const wanted = slots.filter((x): x is Slot & { universityId: string } => x.universityId !== null);
  if (wanted.some((x) => !allowed.has(x.universityId))) throw new UserFacingError("มหาวิทยาลัยที่เลือกไม่ได้ส่งทีมเข้าร่วมรายการนี้");

  await prisma.$transaction(async (tx) => {
    await tx.eventMedal.deleteMany({ where: { sportEventId: eventId } });
    const now = new Date();
    if (wanted.length) await tx.eventMedal.createMany({ data: wanted.map((x) => ({ ...x, sportEventId: eventId, createdAt: now, updatedAt: now })) });
    await writeAudit({ userId: admin.id, action: "EVENT_MEDALS_SAVED", entityType: "SportEvent", entityId: eventId, details: { before: ev.medals, after: wanted } }, tx);
  });
  log.end("saveEventMedals", { eventId, medals: wanted.length });
}

/** Public medal table (all active universities, Olympic order) + who won what. */
export async function getMedalStandings() {
  log.start("getMedalStandings");
  const [universities, medals] = await Promise.all([
    prisma.university.findMany({ where: { isActive: true, deletedAt: null }, select: UNI }),
    prisma.eventMedal.findMany({
      orderBy: [{ sportEvent: { sport: { sortOrder: "asc" } } }, { sportEvent: { sortOrder: "asc" } }, { medal: "asc" }, { position: "asc" }],
      select: { medal: true, universityId: true, sportEvent: { select: { nameTh: true, sport: { select: { nameTh: true } } } } },
    }),
  ]);
  const table = medalTable(universities, medals);
  const totals = { gold: 0, silver: 0, bronze: 0 };
  for (const m of medals) totals[m.medal === "GOLD" ? "gold" : m.medal === "SILVER" ? "silver" : "bronze"]++;
  log.end("getMedalStandings", { universities: universities.length, medals: medals.length });
  return { table, medals, totals };
}
