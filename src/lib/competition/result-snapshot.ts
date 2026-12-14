import { formatScore, type ScoreDetail, type ScoringTypeKey } from "./scoring";

/**
 * The official result frozen into a Match Result. Built only from the stored
 * fixture/ranking (never typed by the result editor). Both the poster and the
 * public detail page render from this, so they always agree.
 */
export interface ResultSide {
  entryId: string;
  code: string;
  shortName: string;
  nameTh: string;
  athletes: string[];
}

export interface ResultSnapshot {
  v: 1;
  kind: "MATCH" | "RANKING";
  sportCode: string;
  sport: string;
  event: string;
  eventFormat: "SINGLE" | "DOUBLE" | "TEAM";
  stage: string;
  round: string | null;
  matchNo: number | null;
  scheduledAt: string | null;
  venue: string | null;
  scoringType: ScoringTypeKey;
  home?: ResultSide;
  away?: ResultSide;
  homeScore?: number;
  awayScore?: number;
  detail?: ScoreDetail | null;
  winner?: "HOME" | "AWAY" | null;
  ranking?: { rank: number | null; score: string | null; code: string; shortName: string; nameTh: string }[];
}

export const GAMES_NAME = "TAKASILA GAMES 2027";
export const GRAPHIC_SIZES = ["1080x1350", "1080x1080", "1920x1080"] as const;
export type GraphicSize = (typeof GRAPHIC_SIZES)[number];
export const GRAPHIC_SIZE_LABEL: Record<GraphicSize, string> = { "1080x1350": "โพสต์ 4:5", "1080x1080": "สี่เหลี่ยม 1:1", "1920x1080": "เว็บไซต์ 16:9" };
export const PHOTO_VARIANTS = { TEAM: "ภาพทีม", ACTION: "ภาพการแข่งขัน", ATHLETE: "ภาพนักกีฬา", ATMOSPHERE: "ภาพบรรยากาศ" } as const;
export type PhotoVariant = keyof typeof PHOTO_VARIANTS;

/** Only the parts that make up the result: used to detect an official score change. */
export function scoreKey(s: ResultSnapshot): string {
  return JSON.stringify(
    s.kind === "MATCH"
      ? [s.home?.entryId, s.away?.entryId, s.homeScore, s.awayScore, s.detail?.sets ?? null, s.detail?.pens ?? null, s.winner]
      : (s.ranking ?? []).map((r) => [r.code, r.rank, r.score]),
  );
}

/** What one set/game/frame is called in this sport. */
export function setWord(sportCode: string): string {
  if (sportCode === "SP015") return "เฟรม";
  if (["SP005", "SP009", "SP013"].includes(sportCode)) return "เกม";
  return "เซต";
}

export interface ScoreText {
  /** big score ("3 – 1"); null for rankings */
  main: string | null;
  /** caption under the big score (e.g. "เซตที่ชนะ") */
  mainCaption: string | null;
  /** per set/game/frame or penalties */
  details: { label: string; value: string }[];
  /** final outcome sentence */
  outcome: string;
}

/** Sport-specific wording of the result, shared by the poster and the web page. */
export function scoreText(s: ResultSnapshot): ScoreText {
  if (s.kind === "RANKING") {
    const first = s.ranking?.find((r) => r.rank === 1);
    return { main: null, mainCaption: null, details: [], outcome: first ? `อันดับ 1: ${first.nameTh}` : "ยังไม่มีผลจัดอันดับ" };
  }
  const type = s.scoringType;
  const home = s.home!;
  const away = s.away!;
  const main = `${formatScore(type, s.homeScore)} – ${formatScore(type, s.awayScore)}`;
  const details: ScoreText["details"] = [];
  let mainCaption: string | null = null;
  if (type === "SETS" && !s.detail?.walkover) {
    const w = setWord(s.sportCode);
    mainCaption = `${w}ที่ชนะ`;
    (s.detail?.sets ?? []).forEach(([h, a], i) => details.push({ label: `${w}ที่ ${i + 1}`, value: s.detail?.forfeits?.includes(i) ? `${h} – ${a} (ปรับแพ้)` : `${h} – ${a}` }));
  }
  if (type === "GOALS" && s.detail?.pens) details.push({ label: "ดวลจุดโทษ", value: `${s.detail.pens[0]} – ${s.detail.pens[1]}` });
  if (type === "HALF_POINTS") mainCaption = "แต้ม (ชนะ 1 · เสมอ ½ · แพ้ 0)";
  if (s.detail?.walkover) mainCaption = "ชนะบาย (W.O.) — คู่แข่งขันไม่มาแข่งขัน";
  const winner = s.winner === "HOME" ? home : s.winner === "AWAY" ? away : null;
  const byPens = type === "GOALS" && s.homeScore === s.awayScore && Boolean(winner);
  const outcome = s.detail?.walkover && winner ? `${winner.nameTh} ชนะบาย (W.O.)` : winner ? `${winner.nameTh} ชนะ${byPens ? " (ดวลจุดโทษ)" : ""}` : "เสมอ";
  return { main, mainCaption, details, outcome };
}
