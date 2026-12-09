/** Olympic-style medal table: gold, then silver, then bronze; equal counts share a rank. */
export type MedalKind = "GOLD" | "SILVER" | "BRONZE";

export interface MedalRow<U> {
  university: U;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
  rank: number;
}

export function medalTable<U extends { id: string; nameTh: string }>(universities: U[], medals: { universityId: string; medal: MedalKind }[]): MedalRow<U>[] {
  const rows = new Map(universities.map((u) => [u.id, { university: u, gold: 0, silver: 0, bronze: 0, total: 0, rank: 0 }]));
  for (const m of medals) {
    const r = rows.get(m.universityId);
    if (!r) continue;
    if (m.medal === "GOLD") r.gold++;
    else if (m.medal === "SILVER") r.silver++;
    else r.bronze++;
    r.total++;
  }
  const list = [...rows.values()].sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || a.university.nameTh.localeCompare(b.university.nameTh, "th"));
  list.forEach((r, i) => {
    const prev = list[i - 1];
    r.rank = prev && prev.gold === r.gold && prev.silver === r.silver && prev.bronze === r.bronze ? prev.rank : i + 1;
  });
  return list;
}
