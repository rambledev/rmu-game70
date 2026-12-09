import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import type { SessionUser } from "@/lib/auth";

const log = createLogger("StreamService");
const TEAM = { select: { university: { select: { shortName: true, nameTh: true } } } } as const;

/** Sports with a saved programme (for the filter). */
export async function listStreamSports() {
  log.start("listStreamSports");
  const rows = await prisma.sport.findMany({
    where: { deletedAt: null, events: { some: { deletedAt: null, competition: { confirmedAt: { not: null } } } } },
    orderBy: { sortOrder: "asc" },
    select: { id: true, nameTh: true },
  });
  log.end("listStreamSports", { count: rows.length });
  return rows;
}

/** Fixtures + ranking rounds of one sport, optionally one Bangkok day, with their stream links. */
export async function getStreamBoard(sportId: string, day: { gte: Date; lt: Date } | null) {
  log.start("getStreamBoard", { sportId, day: Boolean(day) });
  const events = await prisma.sportEvent.findMany({
    where: { deletedAt: null, sportId, competition: { confirmedAt: { not: null } } },
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    select: {
      id: true, nameTh: true,
      competition: {
        select: {
          stages: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true, name: true, scheduledAt: true, venue: true, streamUrl: true, _count: { select: { matches: true } },
              matches: {
                where: { isBye: false, ...(day ? { scheduledAt: day } : {}) },
                orderBy: [{ scheduledAt: { sort: "asc", nulls: "last" } }, { matchNo: "asc" }],
                select: { id: true, matchNo: true, scheduledAt: true, venue: true, status: true, streamUrl: true, homeLabel: true, awayLabel: true, homeEntry: TEAM, awayEntry: TEAM },
              },
            },
          },
        },
      },
    },
  });
  log.end("getStreamBoard", { events: events.length });
  return events;
}

export async function setStreamUrl(admin: SessionUser, kind: "match" | "stage", id: string, url: string | null) {
  log.start("setStreamUrl", { kind, id, hasUrl: Boolean(url) });
  const before =
    kind === "match"
      ? await prisma.match.findUnique({ where: { id }, select: { streamUrl: true } })
      : await prisma.competitionStage.findUnique({ where: { id }, select: { streamUrl: true } });
  if (!before) throw new UserFacingError(kind === "match" ? "ไม่พบคู่การแข่งขัน" : "ไม่พบรอบการแข่งขัน");
  if (kind === "match") await prisma.match.update({ where: { id }, data: { streamUrl: url } });
  else await prisma.competitionStage.update({ where: { id }, data: { streamUrl: url } });
  await writeAudit({ userId: admin.id, action: url ? "STREAM_LINK_SET" : "STREAM_LINK_REMOVED", entityType: kind === "match" ? "Match" : "CompetitionStage", entityId: id, details: { before: before.streamUrl, after: url } });
  log.end("setStreamUrl", { kind, id });
}
