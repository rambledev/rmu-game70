import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { TEAM_OFFICIAL } from "@/lib/registration-filters";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import type { SessionUser } from "@/lib/auth";
import type { sportEventSchema, sportSchema } from "@/lib/validations/admin";

const log = createLogger("AdminSportService");

export async function listSportsAdmin() {
  log.start("listSportsAdmin");
  const rows = await prisma.sport.findMany({
    where: { deletedAt: null },
    orderBy: { sortOrder: "asc" },
    include: {
      events: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
        select: {
          id: true, code: true, nameTh: true, gender: true, format: true, minAthletes: true, maxAthletes: true, isOpen: true,
          _count: { select: { entries: { where: { deletedAt: null } } } },
        },
      },
      _count: { select: { officials: { where: TEAM_OFFICIAL } } },
    },
  });
  log.end("listSportsAdmin", { count: rows.length });
  return rows;
}

export async function getSportAdmin(id: string) {
  log.start("getSportAdmin", { id });
  const sport = await prisma.sport.findFirst({
    where: { id, deletedAt: null },
    include: {
      events: {
        where: { deletedAt: null },
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { entries: { where: { deletedAt: null } } } } },
      },
    },
  });
  log.end("getSportAdmin", { found: Boolean(sport) });
  return sport;
}

export async function saveSport(admin: SessionUser, id: string | null, input: z.infer<typeof sportSchema>) {
  log.start("saveSport", { id, code: input.code });
  const clash = await prisma.sport.findFirst({ where: { code: input.code, ...(id ? { id: { not: id } } : {}) } });
  if (clash) throw new UserFacingError("รหัสชนิดกีฬานี้มีอยู่แล้ว");
  const sport = id ? await prisma.sport.update({ where: { id }, data: input }) : await prisma.sport.create({ data: input });
  await writeAudit({ userId: admin.id, action: id ? "SPORT_UPDATED" : "SPORT_CREATED", entityType: "Sport", entityId: sport.id, details: { code: sport.code } });
  log.end("saveSport", { id: sport.id });
  return sport;
}

export async function toggleSportOpen(admin: SessionUser, id: string) {
  log.start("toggleSportOpen", { id });
  const sport = await prisma.sport.findFirst({ where: { id, deletedAt: null } });
  if (!sport) throw new UserFacingError("ไม่พบชนิดกีฬา");
  const updated = await prisma.sport.update({ where: { id }, data: { isOpen: !sport.isOpen } });
  await writeAudit({ userId: admin.id, action: updated.isOpen ? "SPORT_OPENED" : "SPORT_CLOSED", entityType: "Sport", entityId: id });
  log.end("toggleSportOpen", { isOpen: updated.isOpen });
  return updated.isOpen;
}

export async function deleteSport(admin: SessionUser, id: string) {
  log.start("deleteSport", { id });
  const entries = await prisma.universitySportEntry.count({ where: { deletedAt: null, sportEvent: { sportId: id } } });
  if (entries > 0) throw new UserFacingError("มีมหาวิทยาลัยส่งรายการในชนิดกีฬานี้แล้ว ไม่สามารถลบได้ (สามารถปิดรับสมัครแทน)");
  const now = new Date();
  await prisma.$transaction([
    prisma.sportEvent.updateMany({ where: { sportId: id, deletedAt: null }, data: { deletedAt: now } }),
    prisma.sport.update({ where: { id }, data: { deletedAt: now } }),
  ]);
  await writeAudit({ userId: admin.id, action: "SPORT_DELETED", entityType: "Sport", entityId: id });
  log.end("deleteSport", { id });
}

export async function getEventAdmin(id: string) {
  log.start("getEventAdmin", { id });
  const ev = await prisma.sportEvent.findFirst({ where: { id, deletedAt: null }, include: { sport: true } });
  log.end("getEventAdmin", { found: Boolean(ev) });
  return ev;
}

export async function saveEvent(admin: SessionUser, id: string | null, input: z.infer<typeof sportEventSchema>) {
  log.start("saveEvent", { id, code: input.code });
  const sport = await prisma.sport.findFirst({ where: { id: input.sportId, deletedAt: null } });
  if (!sport) throw new UserFacingError("ไม่พบชนิดกีฬา");
  const clash = await prisma.sportEvent.findFirst({ where: { code: input.code, ...(id ? { id: { not: id } } : {}) } });
  if (clash) throw new UserFacingError("รหัสรายการแข่งขันนี้มีอยู่แล้ว");
  const ev = id ? await prisma.sportEvent.update({ where: { id }, data: input }) : await prisma.sportEvent.create({ data: input });
  await writeAudit({ userId: admin.id, action: id ? "EVENT_UPDATED" : "EVENT_CREATED", entityType: "SportEvent", entityId: ev.id, details: { code: ev.code } });
  log.end("saveEvent", { id: ev.id });
  return ev;
}

export async function toggleEventOpen(admin: SessionUser, id: string) {
  log.start("toggleEventOpen", { id });
  const ev = await prisma.sportEvent.findFirst({ where: { id, deletedAt: null } });
  if (!ev) throw new UserFacingError("ไม่พบรายการแข่งขัน");
  const updated = await prisma.sportEvent.update({ where: { id }, data: { isOpen: !ev.isOpen } });
  await writeAudit({ userId: admin.id, action: updated.isOpen ? "EVENT_OPENED" : "EVENT_CLOSED", entityType: "SportEvent", entityId: id });
  log.end("toggleEventOpen", { isOpen: updated.isOpen });
  return { isOpen: updated.isOpen, sportId: ev.sportId };
}

export async function deleteEvent(admin: SessionUser, id: string) {
  log.start("deleteEvent", { id });
  const ev = await prisma.sportEvent.findFirst({ where: { id, deletedAt: null } });
  if (!ev) throw new UserFacingError("ไม่พบรายการแข่งขัน");
  const entries = await prisma.universitySportEntry.count({ where: { sportEventId: id, deletedAt: null } });
  if (entries > 0) throw new UserFacingError("มีมหาวิทยาลัยส่งรายการนี้แล้ว ไม่สามารถลบได้ (สามารถปิดรับสมัครแทน)");
  await prisma.sportEvent.update({ where: { id }, data: { deletedAt: new Date() } });
  await writeAudit({ userId: admin.id, action: "EVENT_DELETED", entityType: "SportEvent", entityId: id });
  log.end("deleteEvent", { id });
  return ev.sportId;
}

export async function listEventsAdmin(filter: { q?: string; sport?: string }) {
  log.start("listEventsAdmin", filter);
  const events = await prisma.sportEvent.findMany({
    where: {
      deletedAt: null,
      sport: { deletedAt: null },
      ...(filter.sport ? { sportId: filter.sport } : {}),
      ...(filter.q ? { OR: [{ nameTh: { contains: filter.q, mode: "insensitive" } }, { code: { contains: filter.q, mode: "insensitive" } }] } : {}),
    },
    include: { sport: { select: { nameTh: true, sortOrder: true } }, _count: { select: { entries: { where: { deletedAt: null } } } } },
    orderBy: [{ sport: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });
  log.end("listEventsAdmin", { count: events.length });
  return events;
}
