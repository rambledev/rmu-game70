import { test } from "node:test";
import assert from "node:assert/strict";
import { decideWinner, formatScore, normalizeScore, parseRankValue, rankScores, setText, standings } from "../src/lib/competition/scoring";

test("sets: the set in play does not count until the match ends", () => {
  const sets: [number, number][] = [[25, 20], [18, 25], [10, 8]];
  assert.deepEqual(normalizeScore("SETS", { home: 0, away: 0, sets, status: "LIVE" }).homeScore, 1);
  const done = normalizeScore("SETS", { home: 0, away: 0, sets: [...sets.slice(0, 2), [15, 9]], status: "FINISHED" });
  assert.deepEqual([done.homeScore, done.awayScore], [2, 1]);
});

test("goals: penalties break a draw, period kept", () => {
  const n = normalizeScore("GOALS", { home: 1, away: 1, pens: [4, 3], period: "ดวลจุดโทษ", status: "FINISHED" });
  assert.equal(decideWinner(n.homeScore, n.awayScore, n.detail), "HOME");
  assert.equal(decideWinner(2, 2, null), null);
  assert.equal(normalizeScore("POINTS", { home: 3, away: 1, pens: [1, 0], status: "LIVE" }).detail, null, "pens only for GOALS");
});

test("half points display", () => {
  assert.deepEqual([0, 1, 2, 3].map((v) => formatScore("HALF_POINTS", v)), ["0", "½", "1", "1½"]);
});

test("ranking: times, lower/higher better, ties share a rank", () => {
  assert.equal(parseRankValue("1:05.5"), 65.5);
  assert.ok(Number.isNaN(parseRankValue("abc")));
  const rows = [{ id: "a", score: "72" }, { id: "b", score: "70" }, { id: "c", score: "72" }, { id: "d", score: null }];
  assert.deepEqual([...rankScores("RANK_LOW", rows)], [["a", 2], ["b", 1], ["c", 2], ["d", null]]);
  assert.deepEqual(rankScores("RANK_HIGH", rows).get("a"), 1);
});

test("standings: 3/1/0 points, then goal difference", () => {
  const p = [{ entryId: "x", code: "A1" }, { entryId: "y", code: "A2" }, { entryId: "z", code: "A3" }];
  const m = (h: string, a: string, hs: number, as: number) => ({ status: "FINISHED", homeEntryId: h, awayEntryId: a, homeScore: hs, awayScore: as, winnerEntryId: hs === as ? null : hs > as ? h : a });
  const t = standings(p, [m("x", "y", 1, 1), m("x", "z", 3, 0), m("y", "z", 1, 0), { ...m("y", "x", 9, 0), status: "LIVE" }]);
  assert.deepEqual(t.map((r) => [r.entryId, r.points]), [["x", 4], ["y", 4], ["z", 0]]);
});

test("walkover: fixed score, winner from the flag, details dropped", () => {
  const g = normalizeScore("GOALS", { home: 5, away: 5, walkover: "AWAY", status: "FINISHED" });
  assert.deepEqual([g.homeScore, g.awayScore, g.detail], [0, 3, { walkover: "AWAY" }]);
  assert.equal(decideWinner(g.homeScore, g.awayScore, g.detail), "AWAY");
  const s = normalizeScore("SETS", { home: 0, away: 0, walkover: "HOME", status: "FINISHED" }, 3);
  assert.deepEqual([s.homeScore, s.awayScore], [3, 0]);
  assert.equal(decideWinner(0, 0, { walkover: "HOME" }), "HOME", "even a 0-0 type has a winner");
});

test("late penalty: forfeited frames count and keep their label", () => {
  const sets: [number, number][] = [[0, 1], [70, 20], [10, 60], [55, 40]];
  const n = normalizeScore("SETS", { home: 0, away: 0, sets, forfeits: [0, 7], status: "FINISHED" });
  assert.deepEqual([n.homeScore, n.awayScore], [2, 2]);
  assert.deepEqual(n.detail?.forfeits, [0], "out-of-range index dropped");
  assert.equal(setText(n.detail!, 0, sets[0]), "0-1 (ปรับแพ้)");
  assert.equal(setText(n.detail!, 1, sets[1]), "70-20");
});

test("event winning rules: custom group points and walkover score", () => {
  const ps = [{ entryId: "a", code: "A1" }, { entryId: "b", code: "A2" }];
  const fin = { status: "FINISHED", homeEntryId: "a", awayEntryId: "b" };
  const t = standings(ps, [{ ...fin, homeScore: 2, awayScore: 1, winnerEntryId: "a" }, { ...fin, homeScore: 0, awayScore: 0, winnerEntryId: null }], { winPoints: 2, drawPoints: 1, lossPoints: 1 });
  assert.deepEqual(t.map((r) => r.points), [3, 2]);
  const wo = normalizeScore("GOALS", { home: 0, away: 0, walkover: "HOME", status: "FINISHED" }, 2, 2);
  assert.deepEqual([wo.homeScore, wo.awayScore], [2, 0]);
});
