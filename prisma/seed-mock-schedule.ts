/**
 * MOCK schedule for the demo: builds a programme for every event that has none, draws, confirms,
 * then times every not-yet-played fixture on 27–28 Nov 2570 (2027) from 08:00 (Asia/Bangkok).
 *   day 1 = group stages (or early knockout rounds), day 2 = knockout rounds / finals.
 * Fixtures already LIVE/FINISHED keep their time. Safe to re-run (re-times only SCHEDULED fixtures).
 * Run: npm run db:mock-schedule
 */
import "dotenv/config";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { isRankingType } from "@/lib/competition/scoring";
import { matchDuration } from "@/lib/competition/match-rules";
import { confirmCompetition, drawAll, generateCompetition, getEventRules } from "@/services/admin/competition.service";

const DAYS = ["2027-11-27", "2027-11-28"];
const DAY_START = "08:00";
const DAY_MINUTES = 10 * 60; // aim to finish each day by ~18:00
const BUFFER = 15;
const MAX_COURTS = 8;
const at = (day: number, minutes: number) => new Date(new Date(`${DAYS[day]}T${DAY_START}:00+07:00`).getTime() + minutes * 60_000);

type Fixture = { id: string; round: number; stageOrder: number; kind: string; matchNo: number };

/** Lays rounds out one after another (a team never plays twice at once); courts run in parallel. */
function plan(rounds: Fixture[][], courts: number, slot: number) {
  let t = 0;
  const out: { id: string; minute: number; court: number }[] = [];
  for (const r of rounds) {
    r.forEach((m, i) => out.push({ id: m.id, minute: t + Math.floor(i / courts) * slot, court: (i % courts) + 1 }));
    t += Math.ceil(r.length / courts) * slot;
  }
  return { out, end: t };
}

/** Fewest courts that fit the day; falls back to MAX_COURTS. */
function fit(rounds: Fixture[][], slot: number) {
  for (let c = 1; c <= MAX_COURTS; c++) {
    const p = plan(rounds, c, slot);
    if (p.end <= DAY_MINUTES) return { ...p, courts: c };
  }
  return { ...plan(rounds, MAX_COURTS, slot), courts: MAX_COURTS };
}

const byRound = (ms: Fixture[], key: (m: Fixture) => string) => {
  const map = new Map<string, Fixture[]>();
  for (const m of ms) map.set(key(m), [...(map.get(key(m)) ?? []), m]);
  return [...map.values()];
};

async function main() {
  console.log("[MockSchedule][main] START", { days: DAYS });
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN", status: "ACTIVE", deletedAt: null } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  const events = await prisma.sportEvent.findMany({
    where: { deletedAt: null, sport: { deletedAt: null } },
    orderBy: [{ sport: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    select: {
      id: true, nameTh: true, scoringType: true,
      sport: { select: { nameTh: true, competitionFormats: true, venues: { select: { name: true }, orderBy: { name: "asc" }, take: 1 } } },
      competition: { select: { confirmedAt: true } },
    },
  });

  let rankingIndex = 0;
  const report: string[] = [];
  for (const ev of events) {
    const label = `${ev.sport.nameTh} · ${ev.nameTh}`;
    try {
      // 1. programme
      if (!ev.competition) {
        const formats = ev.sport.competitionFormats;
        const format = isRankingType(ev.scoringType) && formats.includes("RANKING") ? "RANKING" : formats.includes("GROUP_KNOCKOUT") ? "GROUP_KNOCKOUT" : "KNOCKOUT";
        await generateCompetition(admin, ev.id, { format, groupCount: 2, advancePerGroup: 2 });
        console.log("[MockSchedule][main] generated", { label, format });
      }
      if (!ev.competition?.confirmedAt) {
        await drawAll(admin, ev.id);
        await confirmCompetition(admin, ev.id);
      }
      // Demo programme: hidden on the home page when the admin switches mock data off.
      await prisma.competition.update({ where: { sportEventId: ev.id }, data: { isMock: true } });

      // 2. ranking rounds (golf, contests…): one start time per stage, spread over both days
      const stages = await prisma.competitionStage.findMany({ where: { competition: { sportEventId: ev.id }, matches: { none: {} }, status: "SCHEDULED" }, select: { id: true } });
      for (const st of stages) {
        const day = rankingIndex % 2;
        const start = at(day, Math.floor(rankingIndex / 2) * 90);
        await prisma.competitionStage.update({ where: { id: st.id }, data: { scheduledAt: start, venue: ev.sport.venues[0]?.name ?? null } });
        rankingIndex++;
      }

      // 3. fixtures
      const info = await getEventRules(ev.id);
      const slot = matchDuration(info!.scoringType, info!.rules) + BUFFER;
      const ms: Fixture[] = (
        await prisma.match.findMany({
          where: { competition: { sportEventId: ev.id }, isBye: false, status: "SCHEDULED" },
          select: { id: true, round: true, matchNo: true, stage: { select: { sortOrder: true, kind: true } } },
        })
      ).map((m) => ({ id: m.id, round: m.round, matchNo: m.matchNo, stageOrder: m.stage.sortOrder, kind: m.stage.kind }));
      if (ms.length === 0 && stages.length === 0) {
        report.push(`${label}: ไม่มีคู่ที่ต้องลงเวลา`);
        continue;
      }
      const sort = (a: Fixture, b: Fixture) => a.round - b.round || a.stageOrder - b.stageOrder || a.matchNo - b.matchNo;
      const groups = ms.filter((m) => m.kind === "GROUP").sort(sort);
      const knockout = ms.filter((m) => m.kind !== "GROUP").sort((a, b) => a.stageOrder - b.stageOrder || a.round - b.round || a.matchNo - b.matchNo);
      const koRounds = byRound(knockout, (m) => `${m.stageOrder}-${m.round}`);
      // Group rounds run in parallel across groups; knockout-only events keep semis + final for day 2.
      let day1 = groups.length ? byRound(groups, (m) => String(m.round)) : koRounds.slice(0, Math.max(0, koRounds.length - 2));
      let day2 = groups.length ? koRounds : koRounds.slice(Math.max(0, koRounds.length - 2));
      // Group rounds that do not fit day 1 roll over to the morning of day 2, before the knockouts.
      while (groups.length && day1.length > 1 && fit(day1, slot).end > DAY_MINUTES) {
        day2 = [day1[day1.length - 1], ...day2];
        day1 = day1.slice(0, -1);
      }

      const venue = ev.sport.venues[0]?.name ?? null;
      for (const [day, rounds] of [day1, day2].entries()) {
        if (rounds.length === 0) continue;
        const p = fit(rounds, slot);
        for (const x of p.out) {
          const name = p.courts > 1 ? `${venue ?? "สนาม"} ${x.court}` : (venue ?? null);
          await prisma.match.update({ where: { id: x.id }, data: { scheduledAt: at(day, x.minute), venue: name } });
        }
        const endAt = at(day, p.end - BUFFER).toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });
        report.push(`${label}: วันที่ ${DAYS[day]} ${p.out.length} คู่ ใช้ ${p.courts} สนาม จบราว ${endAt}`);
      }
    } catch (error) {
      console.error("[MockSchedule][main] ERROR", { label, error: error instanceof Error ? error.message : error });
      report.push(`${label}: ไม่สำเร็จ — ${error instanceof Error ? error.message : "unknown"}`);
    }
  }
  console.log(report.join("\n"));
  console.log("[MockSchedule][main] END", { events: events.length, rankingStages: rankingIndex });
}

main()
  .catch((error) => {
    console.error("[MockSchedule][main] ERROR", { error });
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
