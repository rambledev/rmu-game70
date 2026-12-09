import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { standings } from "@/lib/competition/scoring";
import { resolveRules } from "@/lib/competition/match-rules";
import type { Prisma } from "@/generated/prisma/client";

/** Public (no login) read model for the realtime results page. Only saved programmes are shown. */
const log = createLogger("LiveService");
const TEAM = { select: { id: true, university: { select: { code: true, shortName: true, nameTh: true } } } } as const;
const PUBLIC = { confirmedAt: { not: null }, sportEvent: { deletedAt: null } } satisfies Prisma.CompetitionWhereInput;

const MATCH_CARD = {
  id: true, matchNo: true, status: true, scheduledAt: true, venue: true, homeScore: true, awayScore: true, scoreDetail: true, winnerEntryId: true, updatedAt: true,
  homeLabel: true, awayLabel: true, homeSlot: { select: { code: true } }, awaySlot: { select: { code: true } }, homeEntry: TEAM, awayEntry: TEAM,
  stage: { select: { name: true } },
  competition: { select: { sportEvent: { select: { id: true, nameTh: true, scoringType: true, sport: { select: { id: true, nameTh: true } } } } } },
} satisfies Prisma.MatchSelect;

export async function getLiveBoard(sportId: string | undefined) {
  log.start("getLiveBoard", { sportId });
  const comp = { ...PUBLIC, ...(sportId ? { sportEvent: { deletedAt: null, sportId } } : {}) } satisfies Prisma.CompetitionWhereInput;
  const [live, liveStages, recent, upcoming, sports] = await Promise.all([
    prisma.match.findMany({ where: { status: "LIVE", competition: comp }, orderBy: { updatedAt: "desc" }, select: MATCH_CARD }),
    prisma.competitionStage.findMany({
      where: { status: "LIVE", competition: comp },
      select: {
        id: true, name: true,
        competition: { select: { sportEvent: { select: { id: true, nameTh: true, scoringType: true, sport: { select: { nameTh: true } } } } } },
        participants: { where: { entryId: { not: null }, rank: { not: null } }, orderBy: { rank: "asc" }, take: 5, select: { id: true, rank: true, score: true, entry: TEAM } },
      },
    }),
    prisma.match.findMany({ where: { status: "FINISHED", isBye: false, competition: comp }, orderBy: { updatedAt: "desc" }, take: 12, select: MATCH_CARD }),
    prisma.match.findMany({
      where: { status: "SCHEDULED", isBye: false, scheduledAt: { gte: new Date(Date.now() - 3 * 60 * 60 * 1000) }, competition: comp },
      orderBy: [{ scheduledAt: "asc" }, { matchNo: "asc" }],
      take: 12,
      select: MATCH_CARD,
    }),
    prisma.sport.findMany({
      where: { deletedAt: null, events: { some: { deletedAt: null, competition: { confirmedAt: { not: null } } } } },
      orderBy: { sortOrder: "asc" },
      select: { id: true, nameTh: true, events: { where: { deletedAt: null, competition: { confirmedAt: { not: null } } }, orderBy: [{ sortOrder: "asc" }, { code: "asc" }], select: { id: true, nameTh: true } } },
    }),
  ]);
  log.end("getLiveBoard", { live: live.length, liveStages: liveStages.length, recent: recent.length, upcoming: upcoming.length });
  return { live, liveStages, recent, upcoming, sports };
}

export type LiveMatchCard = Awaited<ReturnType<typeof getLiveBoard>>["live"][number];

export async function getLiveEvent(eventId: string) {
  log.start("getLiveEvent", { eventId });
  const ev = await prisma.sportEvent.findFirst({
    where: { id: eventId, deletedAt: null, competition: { confirmedAt: { not: null } } },
    select: {
      id: true, nameTh: true, scoringType: true, matchRules: true, sport: { select: { nameTh: true, code: true } },
      competition: {
        select: {
          format: true,
          stages: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true, name: true, kind: true, status: true, scheduledAt: true, venue: true,
              participants: { where: { entryId: { not: null } }, orderBy: { seed: "asc" }, select: { id: true, code: true, entryId: true, rank: true, score: true, entry: TEAM } },
              matches: { where: { isBye: false }, orderBy: [{ round: "asc" }, { matchNo: "asc" }], select: { ...MATCH_CARD, round: true, homeEntryId: true, awayEntryId: true } },
            },
          },
        },
      },
    },
  });
  if (!ev) {
    log.end("getLiveEvent", { found: false });
    return null;
  }
  const rules = resolveRules(ev.sport.code, ev.matchRules);
  const stages = ev.competition!.stages.map((st) => ({
    ...st,
    table: st.kind === "GROUP" ? standings(st.participants, st.matches, rules) : null,
  }));
  log.end("getLiveEvent", { stages: stages.length });
  return { ...ev, stages };
}

/** Cheap change marker the live page polls; it re-renders only when this changes. */
export async function getLiveVersion(): Promise<string> {
  const [m, s] = await Promise.all([
    prisma.match.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.competitionStage.aggregate({ _max: { updatedAt: true }, _count: true }),
  ]);
  return [m._max.updatedAt?.getTime() ?? 0, m._count, s._max.updatedAt?.getTime() ?? 0, s._count].join("-");
}

/** Bangkok calendar day "yyyy-mm-dd" → UTC range. */
function bangkokDay(date: string) {
  const start = new Date(`${date}T00:00:00+07:00`);
  return { gte: start, lt: new Date(start.getTime() + 86_400_000) };
}

export function todayInBangkok(): string {
  return new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * livescore-style table: fixtures of one day (plus anything live now), grouped by
 * sport · event, with goals/cards for the expandable details.
 */
/** date = null → every scheduled fixture (all days). */
export async function getLiveTable(date: string | null, opts: { sportId?: string; liveOnly?: boolean; streamFirst?: boolean }) {
  log.start("getLiveTable", { date, ...opts });
  const comp = { ...PUBLIC, ...(opts.sportId ? { sportEvent: { deletedAt: null, sportId: opts.sportId } } : {}) } satisfies Prisma.CompetitionWhereInput;
  const when = opts.liveOnly ? { status: "LIVE" as const } : date ? { OR: [{ status: "LIVE" as const }, { scheduledAt: bangkokDay(date) }] } : {};
  const [matches, stages, sports, venues] = await Promise.all([
    prisma.match.findMany({
      where: { isBye: false, competition: comp, ...when },
      orderBy: [{ scheduledAt: { sort: "asc", nulls: "last" } }, { matchNo: "asc" }],
      select: {
        id: true, matchNo: true, round: true, status: true, scheduledAt: true, venue: true, streamUrl: true, homeScore: true, awayScore: true, scoreDetail: true, winnerEntryId: true, periodStartedAt: true,
        homeLabel: true, awayLabel: true, homeSlot: { select: { code: true } }, awaySlot: { select: { code: true } }, homeEntry: TEAM, awayEntry: TEAM,
        stage: { select: { name: true, kind: true } },
        events: { orderBy: [{ minute: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }], select: { id: true, type: true, side: true, minute: true, player: true } },
        competition: { select: { sportEvent: { select: { id: true, nameTh: true, scoringType: true, matchRules: true, sortOrder: true, sport: { select: { id: true, code: true, nameTh: true, sortOrder: true } } } } } },
      },
    }),
    prisma.competitionStage.findMany({
      where: { matches: { none: {} }, competition: comp, ...when },
      select: {
        id: true, name: true, status: true, scheduledAt: true, venue: true, streamUrl: true,
        participants: { where: { entryId: { not: null } }, orderBy: [{ rank: { sort: "asc", nulls: "last" } }, { seed: "asc" }], select: { id: true, rank: true, score: true, entry: TEAM } },
        competition: { select: { sportEvent: { select: { id: true, nameTh: true, scoringType: true, matchRules: true, sortOrder: true, sport: { select: { id: true, code: true, nameTh: true, sortOrder: true } } } } } },
      },
    }),
    prisma.sport.findMany({
      where: { deletedAt: null, events: { some: { deletedAt: null, competition: { confirmedAt: { not: null } } } } },
      orderBy: { sortOrder: "asc" },
      select: { id: true, nameTh: true },
    }),
    prisma.venue.findMany({ orderBy: { name: "asc" }, select: { name: true, mapUrl: true, latitude: true, longitude: true, sports: { select: { id: true } } } }),
  ]);

  type Ev = (typeof matches)[number]["competition"]["sportEvent"];
  const groups = new Map<string, { event: Ev; rules: ReturnType<typeof resolveRules>; matches: typeof matches; stages: typeof stages }>();
  const groupOf = (ev: Ev) => {
    let g = groups.get(ev.id);
    if (!g) groups.set(ev.id, (g = { event: ev, rules: resolveRules(ev.sport.code, ev.matchRules), matches: [], stages: [] }));
    return g;
  };
  for (const m of matches) groupOf(m.competition.sportEvent).matches.push(m);
  for (const st of stages) groupOf(st.competition.sportEvent).stages.push(st);
  // Sport order first, then events by their earliest fixture time (unscheduled last).
  const first = (g: { matches: { scheduledAt: Date | null }[]; stages: { scheduledAt: Date | null }[] }) =>
    Math.min(...[...g.matches, ...g.stages].map((x) => x.scheduledAt?.getTime() ?? Infinity));
  const list = [...groups.values()].sort(
    (a, b) => a.event.sport.sortOrder - b.event.sport.sortOrder || first(a) - first(b) || a.event.sortOrder - b.event.sortOrder,
  );
  if (opts.streamFirst) {
    // Streamed fixtures first inside each event (sort is stable, so time order is kept),
    // then events with a stream first, by their earliest streamed fixture.
    const streamed = (x: { streamUrl: string | null }) => (x.streamUrl ? 0 : 1);
    const firstStream = (g: (typeof list)[number]) =>
      Math.min(...[...g.matches, ...g.stages].filter((x) => x.streamUrl).map((x) => x.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER));
    for (const g of list) { g.matches.sort((a, b) => streamed(a) - streamed(b)); g.stages.sort((a, b) => streamed(a) - streamed(b)); }
    list.sort((a, b) => firstStream(a) - firstStream(b));
  }
  const liveCount = matches.filter((m) => m.status === "LIVE").length + stages.filter((s) => s.status === "LIVE").length;
  log.end("getLiveTable", { groups: list.length, matches: matches.length, stages: stages.length, liveCount });
  return { groups: list, sports, liveCount, venues: venues.map(({ sports: sp, ...v }) => ({ ...v, sportIds: sp.map((x) => x.id) })) };
}

