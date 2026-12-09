/**
 * Pure fixture generators (no DB): round robin, knockout bracket with byes,
 * group split. Used by the competition service and covered by unit tests.
 */

/** One side of a fixture: a known entry, or a placeholder label (e.g. "ที่ 1 สาย A"). */
export interface Slot {
  entryId: string | null;
  label: string | null;
  /** Draw position code (e.g. "A1", "5") when the side is a not-yet-drawn position */
  slotCode?: string | null;
}

export interface PlannedMatch {
  matchNo: number;
  round: number;
  home: Slot;
  away: Slot;
  isBye: boolean;
  winner: Slot | null;
  next: { matchNo: number; slot: "HOME" | "AWAY" } | null;
}

export const GROUP_LETTERS = "ABCDEFGHIJKLMNOP";

/** Circle method. Returns rounds of index pairs [home, away]; odd counts get a rest (bye) each round. */
export function roundRobinRounds(n: number): [number, number][][] {
  if (n < 2) return [];
  const ids: (number | null)[] = Array.from({ length: n }, (_, i) => i);
  if (n % 2 === 1) ids.push(null);
  const size = ids.length;
  const rounds: [number, number][][] = [];
  let arr = ids;
  for (let r = 0; r < size - 1; r++) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < size / 2; i++) {
      const a = arr[i];
      const b = arr[size - 1 - i];
      if (a === null || b === null) continue;
      // Alternate the fixed team's side so home/away stays balanced.
      pairs.push(i === 0 && r % 2 === 1 ? [b, a] : [a, b]);
    }
    rounds.push(pairs);
    arr = [arr[0], arr[size - 1], ...arr.slice(1, size - 1)];
  }
  return rounds;
}

export function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** Standard bracket seed order, e.g. 8 → [1,8,4,5,2,7,3,6] (top seeds meet last). */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const next = order.length * 2 + 1;
    order = order.flatMap((s) => [s, next - s]);
  }
  return order;
}

/**
 * Single-elimination bracket. `slots` are in seed order (index 0 = seed 1).
 * Missing seeds become byes: the present side is the winner and is moved into
 * its next match straight away. Matches are numbered from `startNo`.
 */
export function buildKnockout(slots: Slot[], startNo = 1): PlannedMatch[] {
  if (slots.length < 2) return [];
  const size = nextPowerOfTwo(slots.length);
  const order = seedOrder(size);
  const matches: PlannedMatch[] = [];
  let no = startNo;

  let prevRound: PlannedMatch[] = [];
  for (let i = 0; i < size / 2; i++) {
    const a = order[2 * i] <= slots.length ? slots[order[2 * i] - 1] : null;
    const b = order[2 * i + 1] <= slots.length ? slots[order[2 * i + 1] - 1] : null;
    const isBye = !a || !b;
    prevRound.push({
      matchNo: no++,
      round: 1,
      home: a ?? { entryId: null, label: "บาย" },
      away: b ?? { entryId: null, label: "บาย" },
      isBye,
      winner: isBye ? (a ?? b) : null,
      next: null,
    });
  }
  matches.push(...prevRound);

  for (let round = 2; prevRound.length > 1; round++) {
    const current: PlannedMatch[] = [];
    for (let i = 0; i < prevRound.length / 2; i++) {
      const feedHome = prevRound[2 * i];
      const feedAway = prevRound[2 * i + 1];
      const m: PlannedMatch = {
        matchNo: no++,
        round,
        home: feedHome.winner ?? { entryId: null, label: `ผู้ชนะคู่ที่ ${feedHome.matchNo}` },
        away: feedAway.winner ?? { entryId: null, label: `ผู้ชนะคู่ที่ ${feedAway.matchNo}` },
        isBye: false,
        winner: null,
        next: null,
      };
      feedHome.next = { matchNo: m.matchNo, slot: "HOME" };
      feedAway.next = { matchNo: m.matchNo, slot: "AWAY" };
      current.push(m);
    }
    matches.push(...current);
    prevRound = current;
  }
  return matches;
}

/** Thai name of a knockout round from how many matches it has. */
export function knockoutRoundName(matchesInRound: number): string {
  if (matchesInRound === 1) return "รอบชิงชนะเลิศ";
  if (matchesInRound === 2) return "รอบรองชนะเลิศ";
  if (matchesInRound === 4) return "รอบก่อนรองชนะเลิศ";
  return `รอบ ${matchesInRound * 2} ทีม`;
}

/** Snake distribution so draw order spreads evenly across groups (A B C C B A …). */
export function splitIntoGroups<T>(items: T[], groupCount: number): T[][] {
  const groups: T[][] = Array.from({ length: groupCount }, () => []);
  items.forEach((item, i) => {
    const row = Math.floor(i / groupCount);
    const col = row % 2 === 0 ? i % groupCount : groupCount - 1 - (i % groupCount);
    groups[col].push(item);
  });
  return groups;
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Knockout qualifiers from groups, coded "A1" (1st of group A). Winners are
 * seeded first; lower places are rotated across groups so teams from the same
 * group do not meet in the first knockout round when that can be avoided.
 */
export function groupQualifierSlots(groupCount: number, advance: number): Slot[] {
  const letters = [...GROUP_LETTERS.slice(0, groupCount)];
  const build = (rot: number): Slot[] => {
    const out: Slot[] = [];
    for (let place = 1; place <= advance; place++) {
      const shift = place === 1 ? 0 : (rot * (place - 1)) % groupCount;
      for (let i = 0; i < groupCount; i++) out.push({ entryId: null, label: `${letters[(i + shift) % groupCount]}${place}` });
    }
    return out;
  };
  const conflicts = (slots: Slot[]) =>
    buildKnockout(slots).filter((m) => m.round === 1 && !m.isBye && m.home.label?.[0] === m.away.label?.[0]).length;

  let best = build(0);
  let bestScore = conflicts(best);
  for (let rot = 1; rot < groupCount && bestScore > 0; rot++) {
    const candidate = build(rot);
    const score = conflicts(candidate);
    if (score < bestScore) [best, bestScore] = [candidate, score];
  }
  return best;
}
