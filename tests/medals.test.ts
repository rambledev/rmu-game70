import { test } from "node:test";
import assert from "node:assert/strict";
import { medalTable } from "../src/lib/medals";

const U = ["ก", "ข", "ค", "ง"].map((n, i) => ({ id: `u${i}`, nameTh: n }));

test("olympic order: gold first, then silver, then bronze; ties share rank", () => {
  const t = medalTable(U, [
    { universityId: "u0", medal: "SILVER" }, { universityId: "u0", medal: "SILVER" }, { universityId: "u0", medal: "SILVER" },
    { universityId: "u1", medal: "GOLD" },
    { universityId: "u2", medal: "GOLD" }, { universityId: "u2", medal: "BRONZE" },
    { universityId: "u3", medal: "GOLD" }, { universityId: "u3", medal: "BRONZE" },
  ]);
  assert.deepEqual(t.map((r) => [r.university.nameTh, r.rank, r.gold, r.silver, r.bronze, r.total]), [
    ["ค", 1, 1, 0, 1, 2],
    ["ง", 1, 1, 0, 1, 2],
    ["ข", 3, 1, 0, 0, 1],
    ["ก", 4, 0, 3, 0, 3],
  ]);
});

test("universities without medals are listed last, unknown ids ignored", () => {
  const t = medalTable(U.slice(0, 2), [{ universityId: "x", medal: "GOLD" }]);
  assert.deepEqual(t.map((r) => [r.rank, r.total]), [[1, 0], [1, 0]]);
});
