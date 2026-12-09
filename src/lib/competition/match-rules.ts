import { z } from "zod";
import type { ScoringTypeKey } from "./scoring";

/**
 * Per-event match rules: how long a match lasts and how it is scored.
 * Drive the scorer console (periods, clock, set end), the schedule planner and the live clock.
 */
export interface MatchRules {
  /** GOALS/POINTS: playing periods (2 = halves) and their length */
  periods: number;
  periodMinutes: number;
  breakMinutes: number;
  /** SETS: sets/games/frames needed to win, points per set, points in the deciding set */
  setsToWin: number;
  pointsPerSet: number;
  decidingSetPoints: number;
  minutesPerSet: number;
  /** Untimed matches (petanque, chess, ranking sessions): planned slot length */
  matchMinutes: number;
  /** Winning rules: group-table points per result */
  winPoints: number;
  drawPoints: number;
  lossPoints: number;
  /** Score credited to the winner of a walkover (loser 0); 0 = default for the scoring type */
  walkoverScore: number;
  /** Minutes late before a competitor forfeits one set/frame; 0 = no late rule */
  lateMinutes: number;
}

const BASE: MatchRules = { periods: 0, periodMinutes: 0, breakMinutes: 0, setsToWin: 0, pointsPerSet: 0, decidingSetPoints: 0, minutesPerSet: 0, matchMinutes: 60, winPoints: 3, drawPoints: 1, lossPoints: 0, walkoverScore: 0, lateMinutes: 15 };

const SPORT_DEFAULTS: Record<string, Partial<MatchRules>> = {
  SP001: { periods: 2, periodMinutes: 45, breakMinutes: 15 }, // football
  SP002: { periods: 2, periodMinutes: 25, breakMinutes: 10 }, // 7-a-side
  SP007: { periods: 2, periodMinutes: 20, breakMinutes: 10 }, // futsal
  SP018: { periods: 2, periodMinutes: 20, breakMinutes: 10 }, // share ball
  SP004: { periods: 1, periodMinutes: 10, breakMinutes: 0 }, // 3x3 basketball (or first to 21)
  SP003: { setsToWin: 3, pointsPerSet: 25, decidingSetPoints: 15, minutesPerSet: 25 }, // volleyball
  SP005: { setsToWin: 2, pointsPerSet: 21, decidingSetPoints: 21, minutesPerSet: 20 }, // badminton
  SP006: { setsToWin: 2, pointsPerSet: 21, decidingSetPoints: 15, minutesPerSet: 20 }, // sepak takraw
  SP008: { setsToWin: 2, pointsPerSet: 6, decidingSetPoints: 6, minutesPerSet: 45 }, // tennis (games per set)
  SP009: { setsToWin: 3, pointsPerSet: 11, decidingSetPoints: 11, minutesPerSet: 10 }, // table tennis
  SP013: { setsToWin: 2, pointsPerSet: 1, decidingSetPoints: 1, minutesPerSet: 40 }, // e-sports BO3
  SP015: { setsToWin: 3, pointsPerSet: 0, decidingSetPoints: 0, minutesPerSet: 30 }, // snooker best of 5 frames
  SP017: { setsToWin: 2, pointsPerSet: 1, decidingSetPoints: 1, minutesPerSet: 5 }, // tug-of-war best of 3 pulls
  SP010: { matchMinutes: 60 }, // petanque to 13
  SP011: { matchMinutes: 90 }, // makruk
  SP012: { matchMinutes: 45 }, // checkers
};

export function defaultRules(sportCode: string): MatchRules {
  return { ...BASE, ...SPORT_DEFAULTS[sportCode] };
}

const n = (max: number) => z.coerce.number().int().min(0).max(max);
export const matchRulesSchema = z.object({
  periods: n(8), periodMinutes: n(120), breakMinutes: n(60),
  setsToWin: n(9), pointsPerSet: n(999), decidingSetPoints: n(999), minutesPerSet: n(240),
  matchMinutes: n(600),
  winPoints: n(10), drawPoints: n(10), lossPoints: n(10), walkoverScore: n(99), lateMinutes: n(120),
});

/** Stored rules merged over the sport default (tolerates missing/old JSON). */
export function resolveRules(sportCode: string, stored: unknown): MatchRules {
  const parsed = matchRulesSchema.partial().safeParse(stored ?? {});
  return { ...defaultRules(sportCode), ...(parsed.success ? parsed.data : {}) };
}

/** Planned length of one match in minutes (longest case for set sports). */
export function matchDuration(type: ScoringTypeKey, r: MatchRules): number {
  if ((type === "GOALS" || type === "POINTS") && r.periods > 0) return r.periods * r.periodMinutes + (r.periods - 1) * r.breakMinutes;
  if (type === "SETS" && r.setsToWin > 0) return (2 * r.setsToWin - 1) * r.minutesPerSet;
  return r.matchMinutes;
}

export const EXTRA_TIME = "ต่อเวลาพิเศษ";
export const PENALTIES = "ดวลจุดโทษ";

/** Playing periods in order ("ครึ่งแรก", "ครึ่งหลัง" or "ช่วงที่ n"). */
export function playingPeriods(r: MatchRules): string[] {
  if (r.periods === 2) return ["ครึ่งแรก", "ครึ่งหลัง"];
  return Array.from({ length: Math.max(r.periods, 1) }, (_, i) => `ช่วงที่ ${i + 1}`);
}

/** Every phase the scorer can pick, with the break after each playing period. */
export function periodOptions(type: ScoringTypeKey, r: MatchRules): string[] {
  const play = playingPeriods(r);
  const out: string[] = [];
  play.forEach((p, i) => {
    out.push(p);
    if (i < play.length - 1) out.push(r.periods === 2 ? "พักครึ่ง" : `พักหลังช่วงที่ ${i + 1}`);
  });
  if (type === "GOALS") out.push(EXTRA_TIME, PENALTIES);
  return out;
}

/** Is the clock running in this phase? */
export const isPlaying = (period: string | null | undefined, r: MatchRules) => Boolean(period) && (playingPeriods(r).includes(period!) || period === EXTRA_TIME);

/** Match minute for the clock: 1-based, "45+2" once past the period's end. null when not running. */
export function matchMinute(period: string | null | undefined, startedAt: Date | string | null | undefined, r: MatchRules, now = Date.now()): { minute: number; label: string } | null {
  if (!startedAt || !isPlaying(period, r) || r.periodMinutes <= 0) return null;
  const play = playingPeriods(r);
  const index = period === EXTRA_TIME ? play.length : play.indexOf(period!);
  const base = index * r.periodMinutes;
  const end = base + r.periodMinutes;
  const minute = base + Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 60_000)) + 1;
  return { minute, label: period !== EXTRA_TIME && minute > end ? `${end}+${minute - end}'` : `${minute}'` };
}

/** Has the set in play reached its end (target points with a 2-point lead)? */
export function setFinished(set: [number, number], setIndex: number, r: MatchRules): boolean {
  const target = setIndex === 2 * r.setsToWin - 2 ? r.decidingSetPoints : r.pointsPerSet;
  if (target <= 0) return false;
  const [h, a] = set;
  return Math.max(h, a) >= target && Math.abs(h - a) >= (target > 1 ? 2 : 1);
}
