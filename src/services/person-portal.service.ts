import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import type { PersonContext } from "@/lib/auth";

const log = createLogger("PersonPortalService");

/** The signed-in athlete's own data (scoped by the session's personId + universityId). */
export async function getMyProfile(ctx: PersonContext) {
  log.start("getMyProfile", { personId: ctx.personId });
  const person = await prisma.person.findFirst({
    where: { id: ctx.personId, universityId: ctx.universityId, deletedAt: null },
    select: {
      prefix: true, firstName: true, lastName: true, gender: true, birthDate: true, phone: true, email: true, nationalIdLast4: true, photoDocumentId: true,
      university: { select: { nameTh: true, shortName: true } },
      registrations: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { id: true, status: true, reviewNote: true, entry: { select: { status: true, sportEvent: { select: { nameTh: true, sport: { select: { nameTh: true } } } } } } },
      },
      officialRoles: { where: { deletedAt: null }, select: { id: true, position: true, status: true, sport: { select: { nameTh: true } } } },
    },
  });
  log.end("getMyProfile", { found: Boolean(person) });
  return person;
}

const TEAM = { select: { id: true, university: { select: { shortName: true, nameTh: true } } } } as const;

/**
 * Fixtures and results of the teams the athlete is entered in: their university's entry
 * in each event they registered for (not rejected). Ranking sessions are listed with their rank.
 */
export async function getMyFixtures(ctx: PersonContext) {
  log.start("getMyFixtures", { personId: ctx.personId });
  const regs = await prisma.athleteRegistration.findMany({
    where: { personId: ctx.personId, universityId: ctx.universityId, deletedAt: null, status: { not: "REJECTED" } },
    select: { entryId: true },
  });
  const entryIds = regs.map((r) => r.entryId);
  const published = { confirmedAt: { not: null }, sportEvent: { deletedAt: null } } as const;
  const [matches, rankings] = await Promise.all([
    prisma.match.findMany({
      where: { isBye: false, competition: published, OR: [{ homeEntryId: { in: entryIds } }, { awayEntryId: { in: entryIds } }] },
      orderBy: [{ scheduledAt: { sort: "asc", nulls: "last" } }, { matchNo: "asc" }],
      select: {
        id: true, status: true, scheduledAt: true, venue: true, streamUrl: true, homeScore: true, awayScore: true, scoreDetail: true, winnerEntryId: true,
        homeEntryId: true, awayEntryId: true, homeEntry: TEAM, awayEntry: TEAM, stage: { select: { name: true } },
        competition: { select: { sportEvent: { select: { id: true, nameTh: true, scoringType: true, sport: { select: { nameTh: true } } } } } },
      },
    }),
    prisma.stageParticipant.findMany({
      where: { entryId: { in: entryIds }, stage: { kind: "RANKING", competition: published } },
      select: {
        id: true, rank: true, score: true,
        stage: { select: { id: true, name: true, status: true, scheduledAt: true, venue: true, streamUrl: true, competition: { select: { sportEvent: { select: { id: true, nameTh: true, sport: { select: { nameTh: true } } } } } } } },
      },
    }),
  ]);
  log.end("getMyFixtures", { entries: entryIds.length, matches: matches.length, rankings: rankings.length });
  return { entryIds, matches, rankings };
}
