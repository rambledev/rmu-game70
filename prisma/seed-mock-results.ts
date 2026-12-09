/**
 * DEMO ONLY: plays every scheduled fixture and ranking session with made-up results, then
 * sets gold/silver/bronze for each event — so /live, the group tables and the medal table can be previewed.
 * Football (SP001) is left untouched. Goes through the real services, so knockouts and group
 * qualifiers fill in exactly as with real scoring. Undo: restore backups/before-mock-results.dump.
 * Run: npm run db:mock-results
 */
import "dotenv/config";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { saveMatchScore, saveRankingScores } from "@/services/livescore.service";
import { saveEventMedals } from "@/services/medal.service";
import { resolveRules, type MatchRules } from "@/lib/competition/match-rules";
import type { ScoreInput, ScoringTypeKey } from "@/lib/competition/scoring";

const SKIP_SPORTS = ["SP001"];
/** Demo storyline: this university (short name) wins most of its matches and tops the medal table. */
const FAVOURITE = "มรม.";
const FAVOURITE_WIN = 0.68;
const UNI = { select: { university: { select: { shortName: true } } } } as const;
const where = { deletedAt: null, sport: { code: { notIn: SKIP_SPORTS } }, competition: { confirmedAt: { not: null } } } as const;

// deterministic PRNG so a re-run from the same backup gives the same results
let seed = 2570;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));

/** One set/frame/game won by the winner, returned as [winner, loser]. */
function setScore(r: MatchRules, index: number): [number, number] {
  const target = index === 2 * r.setsToWin - 2 ? r.decidingSetPoints : r.pointsPerSet;
  if (target === 0) { const w = int(60, 120); return [w, int(5, w - 15)]; } // snooker frame points
  if (target === 1) return [1, 0];
  return [target, int(0, target - 2)];
}

function mockScore(type: ScoringTypeKey, sportCode: string, r: MatchRules, knockout: boolean, favourite: "HOME" | "AWAY" | null): ScoreInput {
  const homeWins = rnd() < (favourite === "HOME" ? FAVOURITE_WIN : favourite === "AWAY" ? 1 - FAVOURITE_WIN : 0.5);
  const flip = ([w, l]: [number, number]): [number, number] => (homeWins ? [w, l] : [l, w]);
  if (type === "SETS") {
    const s = Math.max(r.setsToWin, 1);
    const lost = int(0, s - 1);
    // winner takes the last set; the loser's sets are spread among the earlier ones
    const order = [...Array(s - 1).fill(true), ...Array(lost).fill(false)].sort(() => rnd() - 0.5);
    const sets = [...order, true].map((winnerTook, i) => {
      const [w, l] = setScore(r, i);
      return flip(winnerTook ? [w, l] : [l, w]);
    });
    return { home: 0, away: 0, sets, status: "FINISHED" };
  }
  if (type === "HALF_POINTS") {
    const [h, a] = !knockout && rnd() < 0.2 ? [1, 1] : flip([2, 0]);
    return { home: h, away: a, status: "FINISHED" };
  }
  if (type === "POINTS") {
    const [h, a] = sportCode === "SP010" ? flip([13, int(0, 12)]) : flip([int(15, 21), int(6, 14)]);
    return { home: h, away: a, status: "FINISHED" };
  }
  // GOALS: share ball scores high; a draw only in group play, knockouts that end level go to penalties
  const max = sportCode === "SP018" ? 14 : 5;
  const l = int(0, max - 1);
  if (!knockout && rnd() < 0.15) return { home: l, away: l, status: "FINISHED" };
  const w = int(l + 1, max);
  const pens = knockout && rnd() < 0.2;
  const [h, a] = pens ? [l, l] : flip([w, l]);
  return { home: h, away: a, status: "FINISHED", pens: pens ? flip([int(3, 5), int(0, 2)]) : null };
}

function rankValue(type: ScoringTypeKey, sportCode: string, favourite: boolean): string {
  const best = favourite && rnd() < FAVOURITE_WIN;
  if (type === "RANK_HIGH") return (best ? 99 : int(6500, 9800) / 100).toFixed(2); // judges' score
  if (sportCode === "SP014") return String(best ? 68 : int(70, 96)); // golf strokes
  return best ? "37.50" : `${int(38, 75)}.${String(int(0, 99)).padStart(2, "0")}`; // race time (seconds)
}

async function playMatches(admin: SessionUser) {
  let total = 0;
  for (;;) {
    // knockouts fill in as earlier rounds finish, so keep sweeping until nothing is playable
    const ready = await prisma.match.findMany({
      where: { isBye: false, status: { not: "FINISHED" }, homeEntryId: { not: null }, awayEntryId: { not: null }, competition: { sportEvent: where } },
      orderBy: [{ stage: { sortOrder: "asc" } }, { round: "asc" }, { matchNo: "asc" }],
      select: { id: true, homeEntry: UNI, awayEntry: UNI, stage: { select: { kind: true } }, competition: { select: { sportEvent: { select: { scoringType: true, matchRules: true, sport: { select: { code: true } } } } } } },
    });
    if (ready.length === 0) break;
    for (const m of ready) {
      const ev = m.competition.sportEvent;
      const favourite = m.homeEntry?.university.shortName === FAVOURITE ? "HOME" : m.awayEntry?.university.shortName === FAVOURITE ? "AWAY" : null;
      await saveMatchScore(admin, m.id, mockScore(ev.scoringType, ev.sport.code, resolveRules(ev.sport.code, ev.matchRules), m.stage.kind === "KNOCKOUT", favourite));
    }
    total += ready.length;
    console.log(`[MockResults][playMatches] played ${ready.length} (total ${total})`);
  }
  return total;
}

async function playRankings(admin: SessionUser) {
  const stages = await prisma.competitionStage.findMany({
    where: { kind: "RANKING", status: { not: "FINISHED" }, competition: { sportEvent: where } },
    select: { id: true, participants: { where: { entryId: { not: null } }, select: { id: true, entry: UNI } }, competition: { select: { sportEvent: { select: { scoringType: true, sport: { select: { code: true } } } } } } },
  });
  for (const st of stages) {
    const ev = st.competition.sportEvent;
    await saveRankingScores(admin, st.id, new Map(st.participants.map((p) => [p.id, rankValue(ev.scoringType, ev.sport.code, p.entry?.university.shortName === FAVOURITE)])), "FINISHED");
  }
  return stages.length;
}

/** Gold/silver from the final (or ranks 1-2), bronze for both beaten semi-finalists (or rank 3). */
async function setMedals(admin: SessionUser) {
  const events = await prisma.sportEvent.findMany({
    where,
    select: {
      id: true, nameTh: true,
      competition: {
        select: {
          stages: {
            orderBy: { sortOrder: "asc" },
            select: {
              kind: true,
              participants: { where: { rank: { not: null } }, orderBy: { rank: "asc" }, select: { rank: true, entry: { select: { universityId: true } } } },
              matches: { where: { isBye: false }, select: { id: true, round: true, nextMatchId: true, status: true, homeEntryId: true, awayEntryId: true, winnerEntryId: true } },
            },
          },
        },
      },
    },
  });
  const entryUni = new Map((await prisma.universitySportEntry.findMany({ select: { id: true, universityId: true } })).map((e) => [e.id, e.universityId]));
  let count = 0;
  for (const ev of events) {
    const stages = ev.competition?.stages ?? [];
    const ko = stages.filter((s) => s.kind === "KNOCKOUT").at(-1);
    const ranking = stages.filter((s) => s.kind === "RANKING").at(-1);
    let medals: { gold: string | null; silver: string | null; bronze1: string | null; bronze2: string | null } | null = null;
    if (ko) {
      const final = ko.matches.filter((m) => !m.nextMatchId).sort((a, b) => b.round - a.round)[0];
      if (final?.status !== "FINISHED" || !final.winnerEntryId) { console.warn(`[MockResults][setMedals] no finished final: ${ev.nameTh}`); continue; }
      const loser = (m: typeof final) => (m.winnerEntryId === m.homeEntryId ? m.awayEntryId : m.homeEntryId);
      const semis = ko.matches.filter((m) => m.nextMatchId === final.id && m.winnerEntryId);
      const uni = (e: string | null | undefined) => (e ? entryUni.get(e) ?? null : null);
      medals = { gold: uni(final.winnerEntryId), silver: uni(loser(final)), bronze1: uni(semis[0] && loser(semis[0])), bronze2: uni(semis[1] && loser(semis[1])) };
    } else if (ranking) {
      const at = (rank: number) => ranking.participants.find((p) => p.rank === rank)?.entry?.universityId ?? null;
      medals = { gold: at(1), silver: at(2), bronze1: at(3), bronze2: null };
    }
    if (!medals) continue;
    if (!medals.bronze1 && medals.bronze2) medals = { ...medals, bronze1: medals.bronze2, bronze2: null };
    await saveEventMedals(admin, ev.id, medals);
    count++;
  }
  return count;
}

type Medals = { gold: string | null; silver: string | null; bronze1: string | null; bronze2: string | null };
/** A result change that keeps results and medals consistent: flip a final, or swap two podium places of a ranking. */
type Op = { eventId: string; medals: Medals; apply: () => Promise<void> };

const tally = (all: Medals[]) => {
  const t = new Map<string, [number, number, number]>();
  const add = (u: string | null, i: 0 | 1 | 2) => { if (!u) return; const r = t.get(u) ?? [0, 0, 0]; r[i]++; t.set(u, r); };
  for (const m of all) { add(m.gold, 0); add(m.silver, 1); add(m.bronze1, 2); add(m.bronze2, 2); }
  return t;
};
const cmp = (a: number[], b: number[]) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2];

/**
 * Demo storyline: two universities end with identical gold/silver/bronze so the table shows a shared rank.
 * Tries every single change, then every pair, and keeps the one giving the highest shared rank
 * while FAVOURITE stays first on its own.
 */
async function makeTie(admin: SessionUser) {
  const events = await prisma.sportEvent.findMany({ where, select: { id: true, nameTh: true, medals: { select: { medal: true, position: true, universityId: true } } } });
  const current = new Map<string, Medals>(events.map((e) => {
    const at = (medal: string, position: number) => e.medals.find((m) => m.medal === medal && m.position === position)?.universityId ?? null;
    return [e.id, { gold: at("GOLD", 1), silver: at("SILVER", 1), bronze1: at("BRONZE", 1), bronze2: at("BRONZE", 2) }];
  }));
  const fav = (await prisma.university.findFirstOrThrow({ where: { shortName: FAVOURITE } })).id;
  const ops: Op[] = [];
  for (const e of events) {
    const m = current.get(e.id)!;
    const final = await prisma.match.findFirst({
      where: { competition: { sportEventId: e.id }, stage: { kind: "KNOCKOUT" }, isBye: false, nextMatchId: null, status: "FINISHED" },
      orderBy: { round: "desc" },
      select: { id: true, homeScore: true, awayScore: true, scoreDetail: true },
    });
    if (final) {
      ops.push({ eventId: e.id, medals: { ...m, gold: m.silver, silver: m.gold }, apply: async () => {
        const d = (final.scoreDetail ?? {}) as { sets?: [number, number][]; pens?: [number, number] };
        await saveMatchScore(admin, final.id, { home: final.awayScore ?? 0, away: final.homeScore ?? 0, sets: d.sets?.map(([h, a]) => [a, h]), pens: d.pens ? [d.pens[1], d.pens[0]] : null, status: "FINISHED" });
      } });
      continue;
    }
    const stage = await prisma.competitionStage.findFirst({ where: { competition: { sportEventId: e.id }, kind: "RANKING" }, orderBy: { sortOrder: "desc" }, select: { id: true, participants: { where: { entryId: { not: null } }, select: { id: true, rank: true, score: true } } } });
    if (!stage) continue;
    const keys = ["gold", "silver", "bronze1"] as const;
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]] as const) {
      const pa = stage.participants.find((p) => p.rank === a + 1);
      const pb = stage.participants.find((p) => p.rank === b + 1);
      if (!pa || !pb) continue;
      ops.push({ eventId: e.id, medals: { ...m, [keys[a]]: m[keys[b]], [keys[b]]: m[keys[a]] }, apply: async () => {
        const scores = new Map(stage.participants.map((p) => [p.id, p.score ?? ""]));
        scores.set(pa.id, pb.score ?? ""); scores.set(pb.id, pa.score ?? "");
        await saveRankingScores(admin, stage.id, scores, "FINISHED");
      } });
    }
  }
  // rank of the best shared place a set of changes produces (Infinity = no tie / favourite not alone on top)
  const evaluate = (chosen: Op[]) => {
    const next = new Map(current);
    for (const op of chosen) next.set(op.eventId, op.medals);
    const rows = [...tally([...next.values()]).entries()].sort((x, y) => cmp(x[1], y[1]));
    if (rows[0]?.[0] !== fav || (rows[1] && cmp(rows[0][1], rows[1][1]) === 0)) return Infinity;
    const i = rows.findIndex((r, k) => k > 0 && cmp(r[1], rows[k - 1][1]) === 0);
    return i < 0 ? Infinity : i; // i-1 and i share a place
  };
  let best: { ops: Op[]; place: number } = { ops: [], place: evaluate([]) };
  for (const a of ops) {
    const place = evaluate([a]);
    if (place < best.place) best = { ops: [a], place };
  }
  if (best.place > 2) {
    for (let i = 0; i < ops.length; i++) for (let j = i + 1; j < ops.length; j++) {
      if (ops[i].eventId === ops[j].eventId) continue;
      const place = evaluate([ops[i], ops[j]]);
      if (place < best.place) best = { ops: [ops[i], ops[j]], place };
    }
  }
  if (best.place === Infinity) { console.warn("[MockResults][makeTie] no tie found"); return null; }
  for (const op of best.ops) {
    await op.apply();
    await saveEventMedals(admin, op.eventId, op.medals);
  }
  console.log("[MockResults][makeTie] END", { changes: best.ops.map((o) => events.find((e) => e.id === o.eventId)?.nameTh), sharedRank: best.place });
  return best.place;
}

async function main() {
  console.log("[MockResults][main] START", { skip: SKIP_SPORTS });
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  // --tie-only: just add the shared-rank case to results already in the database
  const tieOnly = process.argv.includes("--tie-only");
  const matches = tieOnly ? 0 : await playMatches(admin);
  const rankings = tieOnly ? 0 : await playRankings(admin);
  const medals = tieOnly ? 0 : await setMedals(admin);
  const tie = await makeTie(admin);
  console.log("[MockResults][main] END", { matches, rankings, medalEvents: medals, tieAtIndex: tie });
}

main()
  .catch((error) => {
    console.error("[MockResults][main] ERROR", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
