import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreKey, scoreText, type ResultSnapshot } from "../src/lib/competition/result-snapshot";

const side = (code: string) => ({ entryId: code, code, shortName: code, nameTh: `มรภ.${code}`, athletes: [] });
const base = { v: 1, kind: "MATCH", sport: "x", event: "y", eventFormat: "TEAM", stage: "สาย A", round: null, matchNo: 1, scheduledAt: null, venue: null, home: side("A"), away: side("B") } as const;

test("volleyball: every set + sets won", () => {
  const t = scoreText({ ...base, sportCode: "SP003", scoringType: "SETS", homeScore: 2, awayScore: 1, detail: { sets: [[25, 20], [18, 25], [15, 9]] }, winner: "HOME" });
  assert.equal(t.main, "2 – 1");
  assert.deepEqual(t.details.map((d) => `${d.label} ${d.value}`), ["เซตที่ 1 25 – 20", "เซตที่ 2 18 – 25", "เซตที่ 3 15 – 9"]);
  assert.equal(t.outcome, "มรภ.A ชนะ");
});

test("snooker: frames", () => {
  const t = scoreText({ ...base, sportCode: "SP015", scoringType: "SETS", homeScore: 1, awayScore: 2, detail: { sets: [[70, 12], [3, 88], [40, 61]] }, winner: "AWAY" });
  assert.equal(t.details[1].label, "เฟรมที่ 2");
  assert.equal(t.mainCaption, "เฟรมที่ชนะ");
});

test("football: goals, penalties, draw", () => {
  const pk = scoreText({ ...base, sportCode: "SP001", scoringType: "GOALS", homeScore: 1, awayScore: 1, detail: { pens: [3, 4] }, winner: "AWAY" });
  assert.equal(pk.main, "1 – 1");
  assert.deepEqual(pk.details, [{ label: "ดวลจุดโทษ", value: "3 – 4" }]);
  assert.equal(pk.outcome, "มรภ.B ชนะ (ดวลจุดโทษ)");
  assert.equal(scoreText({ ...base, sportCode: "SP001", scoringType: "GOALS", homeScore: 0, awayScore: 0, detail: null, winner: null }).outcome, "เสมอ");
});

test("golf ranking + score key reacts to a changed result", () => {
  const g: ResultSnapshot = { ...base, kind: "RANKING", sportCode: "SP014", scoringType: "RANK_LOW", home: undefined, away: undefined, ranking: [{ rank: 1, score: "70", code: "A", shortName: "A", nameTh: "มรภ.A" }] };
  assert.equal(scoreText(g).outcome, "อันดับ 1: มรภ.A");
  assert.notEqual(scoreKey(g), scoreKey({ ...g, ranking: [{ ...g.ranking![0], score: "71" }] }));
});
