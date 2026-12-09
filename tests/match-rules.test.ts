import { test } from "node:test";
import assert from "node:assert/strict";
import { matchDuration, matchMinute, periodOptions, resolveRules, setFinished } from "../src/lib/competition/match-rules";

test("defaults per sport + stored overrides", () => {
  const f = resolveRules("SP001", { periodMinutes: 40 });
  assert.equal(f.periods, 2);
  assert.equal(f.periodMinutes, 40);
  assert.equal(matchDuration("GOALS", resolveRules("SP001", null)), 105, "2x45 + 15");
  assert.equal(matchDuration("SETS", resolveRules("SP003", null)), 125, "best of 5 x 25 min");
  assert.deepEqual(periodOptions("GOALS", resolveRules("SP007", null)), ["ครึ่งแรก", "พักครึ่ง", "ครึ่งหลัง", "ต่อเวลาพิเศษ", "ดวลจุดโทษ"]);
});

test("match clock: second half and stoppage time", () => {
  const r = resolveRules("SP001", null);
  const start = new Date("2027-01-20T10:00:00Z");
  assert.equal(matchMinute("ครึ่งหลัง", start, r, start.getTime() + 10 * 60_000)!.label, "56'");
  assert.equal(matchMinute("ครึ่งแรก", start, r, start.getTime() + 46 * 60_000)!.label, "45+2'");
  assert.equal(matchMinute("พักครึ่ง", start, r, start.getTime()), null);
});

test("set end needs target and a 2-point lead; deciding set uses its own target", () => {
  const r = resolveRules("SP003", null);
  assert.equal(setFinished([25, 24], 0, r), false);
  assert.equal(setFinished([26, 24], 0, r), true);
  assert.equal(setFinished([15, 12], 4, r), true, "5th set to 15");
});
