import { z } from "zod";

/**
 * Sport-specific scoring rules. Pure functions (no I/O) shared by the scorer
 * console, the services and the public live page.
 */

export type ScoringTypeKey = "GOALS" | "SETS" | "POINTS" | "HALF_POINTS" | "RANK_LOW" | "RANK_HIGH";

export const SCORING_TYPE_LABEL: Record<ScoringTypeKey, string> = {
  GOALS: "ประตู/ลูก (เสมอในรอบแพ้คัดออกใช้ดวลจุดโทษ)",
  SETS: "นับเซต/เกม (บันทึกแต้มรายเซต)",
  POINTS: "คะแนนรวม",
  HALF_POINTS: "แต้ม ชนะ 1 / เสมอ ½ / แพ้ 0 (หมากกระดาน)",
  RANK_LOW: "จัดอันดับ — ค่าน้อยดีกว่า (เวลา/สโตรก)",
  RANK_HIGH: "จัดอันดับ — ค่ามากดีกว่า (คะแนนกรรมการ)",
};

export const SCORING_TYPES = Object.keys(SCORING_TYPE_LABEL) as ScoringTypeKey[];

/** Match phase shown to spectators (GOALS / POINTS sports). */
export const MATCH_PERIODS = ["ครึ่งแรก", "พักครึ่ง", "ครึ่งหลัง", "ต่อเวลาพิเศษ", "ดวลจุดโทษ"] as const;

export const isRankingType = (t: ScoringTypeKey) => t === "RANK_LOW" || t === "RANK_HIGH";

export interface ScoreDetail {
  sets?: [number, number][];
  pens?: [number, number] | null;
  period?: string | null;
  /** Winner by walkover (ชนะบาย): the other side did not turn up. */
  walkover?: "HOME" | "AWAY" | null;
  /** Indexes of sets/frames awarded as a penalty (late arrival) instead of being played. */
  forfeits?: number[];
}

/**
 * Score credited for a walkover: the event's rule (`custom` > 0), else the type default
 * (football 3-0, sets/frames "best-of" won 0, board games one win, points 0-0 with the winner flagged).
 */
export function walkoverScore(type: ScoringTypeKey, setsToWin: number, custom = 0): [number, number] {
  if (custom > 0) return [custom, 0];
  if (type === "GOALS") return [3, 0];
  if (type === "SETS") return [Math.max(setsToWin, 1), 0];
  if (type === "HALF_POINTS") return [2, 0];
  return [0, 0];
}

/** "21-15", or "1-0 (ปรับแพ้)" for a set awarded as a penalty. */
export const setText = (d: ScoreDetail | null | undefined, i: number, [h, a]: [number, number]) => (d?.forfeits?.includes(i) ? `${h}-${a} (ปรับแพ้)` : `${h}-${a}`);

const score = z.number().int().min(0).max(999);

/** What the scorer console sends on every change (full state, last write wins). */
export const scoreInputSchema = z.object({
  home: score,
  away: score,
  sets: z.array(z.tuple([score, score])).min(1).max(9).optional(),
  pens: z.tuple([score, score]).nullable().optional(),
  period: z.string().trim().max(40).nullable().optional(),
  status: z.enum(["LIVE", "FINISHED"]),
  walkover: z.enum(["HOME", "AWAY"]).nullable().optional(),
  forfeits: z.array(z.number().int().min(0).max(8)).max(9).optional(),
  /** In-game incident change sent together with the score it belongs to (one ordered request). */
  event: z
    .object({
      add: z.object({ type: z.enum(["GOAL", "YELLOW_CARD", "RED_CARD"]), side: z.enum(["HOME", "AWAY"]), player: z.string().trim().max(100).nullable().optional(), minute: z.number().int().min(0).max(300).nullable().optional() }).optional(),
      removeId: z.uuid().optional(),
      removeLastGoal: z.enum(["HOME", "AWAY"]).optional(),
    })
    .optional(),
});
export type ScoreInput = z.infer<typeof scoreInputSchema>;

/** Turns console input into the stored columns. SETS: the score is sets won (the set in play does not count yet). */
export function normalizeScore(type: ScoringTypeKey, input: ScoreInput, setsToWin = 2, woScore = 0): { homeScore: number; awayScore: number; detail: ScoreDetail | null } {
  if (input.walkover) {
    const [w, l] = walkoverScore(type, setsToWin, woScore);
    return { ...(input.walkover === "HOME" ? { homeScore: w, awayScore: l } : { homeScore: l, awayScore: w }), detail: { walkover: input.walkover } };
  }
  if (type === "SETS") {
    const sets = input.sets ?? [[0, 0]];
    const done = input.status === "FINISHED" ? sets : sets.slice(0, -1);
    // a penalty set is stored 1-0 / 0-1 for the side it was awarded to
    const forfeits = [...new Set(input.forfeits ?? [])].filter((i) => i < sets.length && sets[i][0] !== sets[i][1]).sort((a, b) => a - b);
    return {
      homeScore: done.filter(([h, a]) => h > a).length,
      awayScore: done.filter(([h, a]) => a > h).length,
      detail: forfeits.length ? { sets, forfeits } : { sets },
    };
  }
  const detail: ScoreDetail = {};
  if (type === "GOALS" && input.pens) detail.pens = input.pens;
  if ((type === "GOALS" || type === "POINTS") && input.period) detail.period = input.period;
  return { homeScore: input.home, awayScore: input.away, detail: Object.keys(detail).length ? detail : null };
}

/** HOME / AWAY winner, or null for a draw. GOALS draws are decided by penalties when present. */
export function decideWinner(homeScore: number, awayScore: number, detail: ScoreDetail | null): "HOME" | "AWAY" | null {
  if (detail?.walkover) return detail.walkover;
  if (homeScore !== awayScore) return homeScore > awayScore ? "HOME" : "AWAY";
  const p = detail?.pens;
  if (p && p[0] !== p[1]) return p[0] > p[1] ? "HOME" : "AWAY";
  return null;
}

/** Score as shown to people (HALF_POINTS are stored doubled: 3 → "1½"). */
export function formatScore(type: ScoringTypeKey, v: number | null | undefined): string {
  if (v === null || v === undefined) return "-";
  if (type !== "HALF_POINTS") return String(v);
  const whole = Math.floor(v / 2);
  return v % 2 ? (whole ? `${whole}½` : "½") : String(whole);
}

/** Parses a ranking score: "72", "95.5" or a time "1:05.32" (→ seconds). NaN when invalid. */
export function parseRankValue(raw: string): number {
  const s = raw.trim();
  const time = s.match(/^(\d+):([0-5]?\d(?:\.\d+)?)$/);
  if (time) return Number(time[1]) * 60 + Number(time[2]);
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}

/** Ranks by score (ties share a rank, blanks are unranked). */
export function rankScores(type: ScoringTypeKey, rows: { id: string; score: string | null }[]): Map<string, number | null> {
  const dir = type === "RANK_LOW" ? 1 : -1;
  const scored = rows.filter((r) => r.score).map((r) => ({ id: r.id, v: parseRankValue(r.score!) }));
  scored.sort((a, b) => (a.v - b.v) * dir);
  const out = new Map<string, number | null>(rows.map((r) => [r.id, null]));
  scored.forEach((r, i) => out.set(r.id, i > 0 && scored[i - 1].v === r.v ? out.get(scored[i - 1].id)! : i + 1));
  return out;
}

export interface StandingRow {
  entryId: string;
  code: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  for: number;
  against: number;
  points: number;
}

/** Group table from finished matches: win/draw/loss points from the event rules (default 3/1/0). Order: points, difference, scored, draw code. */
export function standings(
  participants: { entryId: string | null; code: string }[],
  matches: { status: string; homeEntryId: string | null; awayEntryId: string | null; homeScore: number | null; awayScore: number | null; winnerEntryId: string | null }[],
  pts: { winPoints: number; drawPoints: number; lossPoints: number } = { winPoints: 3, drawPoints: 1, lossPoints: 0 },
): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  for (const p of participants) {
    if (p.entryId) rows.set(p.entryId, { entryId: p.entryId, code: p.code, played: 0, won: 0, drawn: 0, lost: 0, for: 0, against: 0, points: 0 });
  }
  for (const m of matches) {
    const h = m.homeEntryId ? rows.get(m.homeEntryId) : undefined;
    const a = m.awayEntryId ? rows.get(m.awayEntryId) : undefined;
    if (m.status !== "FINISHED" || !h || !a) continue;
    const hs = m.homeScore ?? 0;
    const as = m.awayScore ?? 0;
    h.played++; a.played++;
    h.for += hs; h.against += as; a.for += as; a.against += hs;
    if (!m.winnerEntryId) { h.drawn++; a.drawn++; h.points += pts.drawPoints; a.points += pts.drawPoints; }
    else {
      const [w, l] = m.winnerEntryId === h.entryId ? [h, a] : [a, h];
      w.won++; w.points += pts.winPoints; l.lost++; l.points += pts.lossPoints;
    }
  }
  return [...rows.values()].sort(
    (x, y) => y.points - x.points || y.for - y.against - (x.for - x.against) || y.for - x.for || x.code.localeCompare(y.code, "en", { numeric: true }),
  );
}
