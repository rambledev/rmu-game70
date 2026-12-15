import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { directionsUrl, findVenue } from "@/lib/geo";
import { formatScore, setText, type ScoreDetail, type ScoringTypeKey } from "@/lib/competition/scoring";
import { todayInBangkok } from "@/services/live.service";
import { UNIVERSITY_IDENTITY, sportMeta, type SportGroup } from "@/features/home/content";
import type { Prisma } from "@/generated/prisma/client";

/** Public home page read model (no login). Everything returned here is sent to the browser. */
const log = createLogger("HomeService");
/** Saved programmes; mock (demo) programmes only while the admin shows mock data. */
const publicComp = (mock: boolean) => ({ confirmedAt: { not: null }, sportEvent: { deletedAt: null }, ...(mock ? {} : { isMock: false }) }) satisfies Prisma.CompetitionWhereInput;
const TEAM = { select: { university: { select: { code: true, nameTh: true, nameEn: true } } } } as const;
const EVENT = { select: { sportEvent: { select: { nameTh: true, scoringType: true, sport: { select: { id: true, nameTh: true, nameEn: true } } } } } } as const;

export type FixtureStatus = "LIVE" | "SCHEDULED" | "FINISHED";
/** Team names in Thai plus English (`shortEn` / `nameEn`, Thai when unknown). */
export interface HomeTeam { code: string; short: string; name: string; shortEn: string; nameEn: string }
export interface HomeFixture {
  id: string;
  status: FixtureStatus;
  time: string;
  /** Bangkok day "yyyy-mm-dd" ("" when unscheduled); formatted per language in the browser. */
  date: string;
  sportId: string;
  sport: string;
  sportEn: string | null;
  title: string;
  venue: string | null;
  venueName: string | null;
  home: HomeTeam | null;
  away: HomeTeam | null;
  homeScore: string | null;
  awayScore: string | null;
  winner: "home" | "away" | null;
  /** Free-text period from the scorer (e.g. "ครึ่งหลัง"), or the current set when only sets are known. */
  progress: string | null;
  progressSet: { n: number; score: string } | null;
  updated: string;
  /** Set scores; label is the set number. */
  periods: { set: number; home: string; away: string }[];
  streamUrl: string | null;
  /** Ranking sessions (no home/away): top of the board. */
  ranking: { team: HomeTeam; score: string | null; rank: number | null }[];
}

const bkk = (d: Date) => new Date(d.getTime() + 7 * 3_600_000);
const hhmm = (d: Date | null) => (d ? bkk(d).toISOString().slice(11, 16) : "");
const dayOf = (d: Date) => bkk(d).toISOString().slice(0, 10);
/** News body text → paragraphs (split on blank lines). */
const paragraphs = (text: string) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

export function team(u: { code: string; nameTh: string; nameEn: string | null }): HomeTeam {
  const idn = UNIVERSITY_IDENTITY[u.nameTh];
  const short = u.nameTh.replace("มหาวิทยาลัยราชภัฏ", "มรภ.");
  return { code: idn?.code ?? u.code, short, name: u.nameTh, shortEn: idn?.shortEn ?? u.nameEn ?? short, nameEn: u.nameEn ?? u.nameTh };
}
function side(entry: { university: { code: string; nameTh: string; nameEn: string | null } } | null, label: string | null, slot: { code: string } | null): HomeTeam {
  if (entry) return team(entry.university);
  const t = label ?? slot?.code;
  return t ? { code: t, short: t, name: t, shortEn: t, nameEn: t } : { code: "TBD", short: "รอผล", name: "รอผล", shortEn: "TBD", nameEn: "TBD" };
}

/** The day to show: today if it has fixtures, else the next day with fixtures, else the last one. */
async function pickDay(mock: boolean): Promise<string | null> {
  const today = todayInBangkok();
  const where = { isBye: false, competition: publicComp(mock), scheduledAt: { not: null } } satisfies Prisma.MatchWhereInput;
  const start = new Date(`${today}T00:00:00+07:00`);
  const next = await prisma.match.findFirst({ where: { ...where, scheduledAt: { gte: start } }, orderBy: { scheduledAt: "asc" }, select: { scheduledAt: true } });
  if (next?.scheduledAt) return dayOf(next.scheduledAt);
  const last = await prisma.match.findFirst({ where, orderBy: { scheduledAt: "desc" }, select: { scheduledAt: true } });
  return last?.scheduledAt ? dayOf(last.scheduledAt) : null;
}

async function getFixtures(venues: { name: string; mapUrl: string | null; latitude: number | null; longitude: number | null; sportIds: string[] }[], mock: boolean) {
  const day = await pickDay(mock);
  const range = day ? { gte: new Date(`${day}T00:00:00+07:00`), lt: new Date(new Date(`${day}T00:00:00+07:00`).getTime() + 86_400_000) } : undefined;
  // The chosen day, anything live now, and every upcoming streamed fixture (for the broadcast list).
  const when = {
    OR: [
      { status: "LIVE" as const },
      ...(range ? [{ scheduledAt: range }] : []),
      { streamUrl: { not: null }, status: "SCHEDULED" as const, scheduledAt: { gte: new Date(Date.now() - 6 * 3_600_000) } },
    ],
  };
  const [matches, stages] = await Promise.all([
    prisma.match.findMany({
      where: { isBye: false, status: { not: "CANCELLED" }, competition: publicComp(mock), ...when },
      orderBy: [{ scheduledAt: { sort: "asc", nulls: "last" } }, { matchNo: "asc" }],
      select: {
        id: true, status: true, scheduledAt: true, venue: true, streamUrl: true, homeScore: true, awayScore: true, scoreDetail: true, updatedAt: true,
        winnerEntryId: true, homeEntryId: true, awayEntryId: true, homeLabel: true, awayLabel: true,
        homeSlot: { select: { code: true } }, awaySlot: { select: { code: true } }, homeEntry: TEAM, awayEntry: TEAM,
        stage: { select: { name: true } }, competition: EVENT,
      },
    }),
    prisma.competitionStage.findMany({
      where: { matches: { none: {} }, competition: publicComp(mock), ...when },
      orderBy: { scheduledAt: { sort: "asc", nulls: "last" } },
      select: {
        id: true, name: true, status: true, scheduledAt: true, venue: true, streamUrl: true, updatedAt: true,
        participants: { where: { entryId: { not: null } }, orderBy: [{ rank: { sort: "asc", nulls: "last" } }, { seed: "asc" }], take: 3, select: { rank: true, score: true, entry: TEAM } },
        competition: EVENT,
      },
    }),
  ]);

  const status = (s: string): FixtureStatus => (s === "LIVE" ? "LIVE" : s === "FINISHED" ? "FINISHED" : "SCHEDULED");
  const venueName = (text: string | null, sportId: string) => findVenue(text, venues, sportId)?.name ?? null;
  const rows: HomeFixture[] = [
    ...matches.map((m) => {
      const ev = m.competition.sportEvent;
      const type = ev.scoringType as ScoringTypeKey;
      const d = (m.scoreDetail ?? {}) as ScoreDetail;
      const sets = d.sets ?? [];
      const started = m.status !== "SCHEDULED";
      const live = m.status === "LIVE";
      return {
        id: m.id, status: status(m.status), time: hhmm(m.scheduledAt), date: m.scheduledAt ? dayOf(m.scheduledAt) : "",
        sportId: ev.sport.id, sport: ev.sport.nameTh, sportEn: ev.sport.nameEn, title: `${ev.nameTh} · ${m.stage.name}`,
        venue: m.venue, venueName: venueName(m.venue, ev.sport.id),
        home: side(m.homeEntry, m.homeLabel, m.homeSlot), away: side(m.awayEntry, m.awayLabel, m.awaySlot),
        homeScore: started ? formatScore(type, m.homeScore) : null, awayScore: started ? formatScore(type, m.awayScore) : null,
        winner: m.winnerEntryId ? (m.winnerEntryId === m.homeEntryId ? "home" : m.winnerEntryId === m.awayEntryId ? "away" : null) : null,
        progress: live ? (d.period ?? null) : null,
        progressSet: live && !d.period && sets.length ? { n: sets.length, score: sets.at(-1)!.join("-") } : null,
        updated: hhmm(m.updatedAt),
        periods: sets.map((s, i) => {
          const [h, a] = setText(d, i, s).split("-");
          return { set: i + 1, home: h, away: a };
        }),
        streamUrl: m.streamUrl, ranking: [],
      } satisfies HomeFixture;
    }),
    ...stages.map((st) => {
      const ev = st.competition.sportEvent;
      return {
        id: st.id, status: status(st.status), time: hhmm(st.scheduledAt), date: st.scheduledAt ? dayOf(st.scheduledAt) : "",
        sportId: ev.sport.id, sport: ev.sport.nameTh, sportEn: ev.sport.nameEn, title: `${ev.nameTh} · ${st.name}`,
        venue: st.venue, venueName: venueName(st.venue, ev.sport.id),
        home: null, away: null, homeScore: null, awayScore: null, winner: null, progress: null, progressSet: null, updated: hhmm(st.updatedAt), periods: [],
        streamUrl: st.streamUrl,
        ranking: st.participants.filter((p) => p.entry).map((p) => ({ team: team(p.entry!.university), score: p.score, rank: p.rank })),
      } satisfies HomeFixture;
    }),
  ];
  const inDay = (r: HomeFixture, at: Date | null) => r.status === "LIVE" || (range && at && at >= range.gte && at < range.lt);
  const atOf = new Map([...matches, ...stages].map((x) => [x.id, x.scheduledAt]));
  const byTime = (a: HomeFixture, b: HomeFixture) => (atOf.get(a.id)?.getTime() ?? Infinity) - (atOf.get(b.id)?.getTime() ?? Infinity);
  const order = { LIVE: 0, SCHEDULED: 1, FINISHED: 2 } as const;
  const schedule = rows.filter((r) => inDay(r, atOf.get(r.id) ?? null)).sort((a, b) => order[a.status] - order[b.status] || byTime(a, b))
    // shortcut: a day is capped at 300 fixtures to keep the page light (filters only see these); filter on the server if a real day gets bigger.
    .slice(0, 300);
  const broadcasts = rows.filter((r) => r.streamUrl && r.status !== "FINISHED").sort((a, b) => order[a.status] - order[b.status] || byTime(a, b)).slice(0, 30);
  return { day, schedule, broadcasts };
}

/** Home page data; `mock` = include demo/sample rows (admin switch on the dashboard). */
export async function getHomeData(mock: boolean) {
  log.start("getHomeData", { mock });
  const real = mock ? {} : { isMock: false };
  const [universities, sports, venuesRaw, medals, athletes, officials, news] = await Promise.all([
    prisma.university.findMany({ where: { isActive: true, deletedAt: null }, orderBy: { code: "asc" }, select: { id: true, code: true, nameTh: true, nameEn: true, province: true } }),
    prisma.sport.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: { id: true, nameTh: true, nameEn: true, events: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" }, select: { nameTh: true } } },
    }),
    prisma.venue.findMany({ where: real, orderBy: { name: "asc" }, select: { id: true, name: true, description: true, latitude: true, longitude: true, mapUrl: true, imageKey: true, sports: { orderBy: { sortOrder: "asc" }, select: { id: true, nameTh: true } } } }),
    prisma.eventMedal.findMany({ where: mock ? {} : { NOT: { sportEvent: { competition: { is: { isMock: true } } } } }, select: { universityId: true, medal: true, sportEvent: { select: { sportId: true } } } }),
    prisma.person.count({ where: { deletedAt: null, ...real, registrations: { some: { deletedAt: null, status: { not: "REJECTED" } } } } }),
    prisma.teamOfficial.count({ where: { deletedAt: null, status: { not: "REJECTED" }, person: real } }),
    prisma.news.findMany({
      where: real,
      orderBy: { publishedAt: "desc" },
      take: 5,
      select: { id: true, category: true, titleTh: true, titleEn: true, leadTh: true, leadEn: true, bodyTh: true, bodyEn: true, imageKey: true, publishedAt: true, updatedAt: true },
    }),
  ]);
  const venues = venuesRaw.map(({ sports: sp, ...v }) => ({ ...v, sportIds: sp.map((s) => s.id), sportNames: sp.map((s) => s.nameTh) }));
  const fixtures = await getFixtures(venues, mock);

  const idOrder = Object.keys(UNIVERSITY_IDENTITY);
  const rank = (nameTh: string) => (idOrder.indexOf(nameTh) + 1 || idOrder.length + 1);
  const unis = universities
    .sort((a, b) => rank(a.nameTh) - rank(b.nameTh) || a.code.localeCompare(b.code))
    .map((u) => {
      const idn = UNIVERSITY_IDENTITY[u.nameTh];
      return { id: u.id, nameTh: u.nameTh, province: u.province, provinceEn: idn?.provinceEn ?? u.province, ...team(u), primary: idn?.primary ?? "#065f46", secondary: idn?.secondary ?? "#0f766e", url: idn?.url ?? null, host: idn?.code === "RMU" };
    });

  const data = {
    ...fixtures,
    universities: unis,
    medals: medals.map((m) => ({ universityId: m.universityId, medal: m.medal, sportId: m.sportEvent.sportId })),
    sports: sports.map((s) => {
      const meta = sportMeta(s.nameTh);
      return { id: s.id, name: s.nameTh, nameEn: s.nameEn, eventCount: s.events.length, events: s.events.map((e) => e.nameTh).join(", "), thumb: meta.thumb, cover: meta.cover, group: meta.group as SportGroup };
    }),
    venues: venues.map((v) => ({
      id: v.id, name: v.name, description: v.description, sportIds: v.sportIds, sportNames: v.sportNames, latitude: v.latitude, longitude: v.longitude,
      image: v.imageKey ? `/api/venues/${v.id}/image` : null,
      directions: directionsUrl(v),
    })),
    news: news.map((n) => ({
      id: n.id,
      category: n.category,
      date: dayOf(n.publishedAt),
      title: { th: n.titleTh, en: n.titleEn },
      lead: { th: n.leadTh, en: n.leadEn },
      body: paragraphs(n.bodyTh).map((th, i) => ({ th, en: paragraphs(n.bodyEn ?? "")[i] ?? null })),
      // Thai reading speed ≈ 600 characters a minute.
      readMinutes: Math.max(1, Math.round((n.leadTh.length + n.bodyTh.length) / 600)),
      image: n.imageKey ? `/api/news/${n.id}/image?v=${n.updatedAt.getTime()}` : null,
    })),
    stats: {
      universities: unis.length, athletes, officials,
      sports: sports.length, events: sports.reduce((n, s) => n + s.events.length, 0), venues: venues.length,
    },
  };
  log.end("getHomeData", { mock, news: news.length, schedule: data.schedule.length, broadcasts: data.broadcasts.length, universities: unis.length, medals: medals.length, venues: venues.length });
  return data;
}

export type HomeData = Awaited<ReturnType<typeof getHomeData>>;
