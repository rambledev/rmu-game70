import { test } from "node:test";
import assert from "node:assert/strict";
import { buildKnockout, groupQualifierSlots, roundRobinRounds, seedOrder, splitIntoGroups, type Slot } from "../src/lib/competition/bracket";

const slots = (n: number): Slot[] => Array.from({ length: n }, (_, i) => ({ entryId: `e${i + 1}`, label: null }));

test("round robin: every pair meets exactly once", () => {
  for (const n of [2, 3, 4, 5, 11]) {
    const seen = new Set<string>();
    for (const round of roundRobinRounds(n)) {
      const inRound = new Set<number>();
      for (const [a, b] of round) {
        assert.ok(!inRound.has(a) && !inRound.has(b), "no team twice in a round");
        inRound.add(a).add(b);
        const key = [a, b].sort().join("-");
        assert.ok(!seen.has(key), `duplicate ${key}`);
        seen.add(key);
      }
    }
    assert.equal(seen.size, (n * (n - 1)) / 2, `n=${n}`);
  }
});

test("seed order keeps top seeds apart", () => {
  assert.deepEqual(seedOrder(4), [1, 4, 2, 3]);
  assert.deepEqual(seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
});

test("knockout with 11 teams: 16-bracket, 5 byes, 15 matches, byes advanced", () => {
  const ms = buildKnockout(slots(11));
  assert.equal(ms.length, 15);
  const byes = ms.filter((m) => m.isBye);
  assert.equal(byes.length, 5);
  for (const b of byes) {
    const next = ms.find((m) => m.matchNo === b.next!.matchNo)!;
    const side = b.next!.slot === "HOME" ? next.home : next.away;
    assert.equal(side.entryId, b.winner!.entryId, "bye winner placed in next match");
  }
  assert.equal(ms.filter((m) => m.next === null).length, 1, "single final");
  // every real team appears exactly once in round 1
  const r1 = ms.filter((m) => m.round === 1).flatMap((m) => [m.home.entryId, m.away.entryId]).filter(Boolean);
  assert.equal(new Set(r1).size, 11);
});

test("knockout with placeholder labels (group qualifiers)", () => {
  const q: Slot[] = ["ที่ 1 สาย A", "ที่ 1 สาย B", "ที่ 2 สาย A", "ที่ 2 สาย B"].map((label) => ({ entryId: null, label }));
  const ms = buildKnockout(q, 21);
  assert.equal(ms[0].matchNo, 21);
  assert.equal(ms[0].home.label, "ที่ 1 สาย A");
  assert.equal(ms[0].away.label, "ที่ 2 สาย B");
  assert.equal(ms[2].home.label, "ผู้ชนะคู่ที่ 21");
});

test("snake groups are balanced", () => {
  const g = splitIntoGroups([...Array(11).keys()], 3);
  assert.deepEqual(g.map((x) => x.length).sort(), [3, 4, 4]);
  assert.deepEqual(g[0].slice(0, 2), [0, 5]);
});

test("group qualifiers: no same-group pairs in the first knockout round", () => {
  for (const [g, adv] of [[2, 2], [3, 2], [4, 2], [3, 3], [4, 1], [5, 2]]) {
    const ms = buildKnockout(groupQualifierSlots(g, adv));
    const clash = ms.filter((m) => m.round === 1 && !m.isBye && m.home.label![0] === m.away.label![0]);
    assert.equal(clash.length, 0, `g=${g} adv=${adv}: ${clash.map((m) => `${m.home.label}-${m.away.label}`)}`);
  }
  const two = buildKnockout(groupQualifierSlots(2, 2));
  assert.deepEqual([two[0].home.label, two[0].away.label], ["A1", "B2"]);
});
