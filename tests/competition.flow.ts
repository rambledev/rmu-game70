/**
 * Integration self-check of competition scheduling against the dev DB (needs `npm run db:test-data`).
 * Run: node --conditions=react-server --import tsx tests/competition.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import {
  confirmCompetition, createMatch, createStage, deleteCompetition, drawAll, listConfirmedSchedules, unconfirmCompetition, drawNext, generateCompetition, getCompetitionWorkspace, resetDraw, setSeeds, updateMatch,
} from "@/services/admin/competition.service";
import { dropTempEvents, tempEvent } from "./temp-event";

async function main() {
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  // A football-type event (head-to-head formats) with 11 approved teams.
  const event = await tempEvent("SP003");
  const n = await prisma.universitySportEntry.count({ where: { sportEventId: event.id, status: "APPROVED", deletedAt: null } });
  console.log("event", event.nameTh, "teams", n);

  const rr = await generateCompetition(admin, event.id, { format: "ROUND_ROBIN" });
  assert.equal(rr.matches, (n * (n - 1)) / 2, "round robin match count");

  const ko = await generateCompetition(admin, event.id, { format: "KNOCKOUT" });
  assert.equal(ko.matches, n - 1 - 0, "knockout: n-1 real matches (byes excluded)");
  const before = await getCompetitionWorkspace(event.id);
  assert.ok(before!.competition!.stages[0].matches.every((m) => m.homeEntryId === null), "no teams before the draw");
  assert.ok(before!.competition!.stages[0].matches.some((m) => m.homeSlot?.code === "1"), "fixtures use position codes");
  await drawAll(admin, event.id);
  const koWs = await getCompetitionWorkspace(event.id);
  const byes = koWs!.competition!.stages[0].matches.filter((m) => m.isBye);
  for (const b of byes) {
    const next = koWs!.competition!.stages[0].matches.find((m) => m.id === b.nextMatchId)!;
    assert.ok([next.homeEntryId, next.awayEntryId].includes(b.winnerEntryId), "bye winner advanced");
  }

  const gk = await generateCompetition(admin, event.id, { format: "GROUP_KNOCKOUT", groupCount: 3, advancePerGroup: 2 });
  // Draw order: A1, B1, C1, A2 …
  const d1 = await drawNext(admin, event.id);
  const d2 = await drawNext(admin, event.id);
  const d4 = [await drawNext(admin, event.id), await drawNext(admin, event.id)][1];
  assert.deepEqual([d1.slotCode, d2.slotCode, d4.slotCode], ["A1", "B1", "A2"]);
  assert.notEqual(d1.entryId, d2.entryId, "a team is drawn only once");
  await drawAll(admin, event.id);
  const ws = await getCompetitionWorkspace(event.id);
  const stages = ws!.competition!.stages;
  const placed = stages.flatMap((st) => st.participants.map((p) => p.entryId));
  assert.equal(new Set(placed).size, n, "every team placed exactly once");
  const a1 = stages[0].participants.find((p) => p.code === "A1")!;
  assert.ok(stages[0].matches.some((m) => m.homeSlot?.code === "A1" && m.homeEntryId === a1.entryId), "fixtures synced from draw");
  await resetDraw(admin, event.id);
  const cleared = await getCompetitionWorkspace(event.id);
  assert.ok(cleared!.competition!.stages[0].matches.every((m) => m.homeEntryId === null && m.homeSlot), "reset clears teams, keeps positions");
  await drawAll(admin, event.id);
  assert.equal(stages.length, 4, "3 groups + knockout");
  assert.equal(stages.slice(0, 3).reduce((s, g) => s + g.participants.length, 0), n, "all teams in a group");
  const ko6 = stages[3].matches;
  assert.equal(ko6.filter((m) => !m.isBye).length, 5, "6 qualifiers → 5 knockout matches");
  const r1 = ko6.filter((m) => m.round === 1 && !m.isBye);
  assert.ok(r1.every((m) => /^[A-C][12]$/.test(m.homeLabel!) && /^[A-C][12]$/.test(m.awayLabel!)), "knockout uses group codes (e.g. A2 vs B2)");
  assert.ok(r1.every((m) => m.homeLabel![0] !== m.awayLabel![0]), "no same-group pair in first knockout round");
  console.log("group+knockout matches", gk.matches);

  await assert.rejects(generateCompetition(admin, event.id, { format: "RANKING" }), /ไม่รองรับ/, "format not allowed for sport");
  await assert.rejects(generateCompetition(admin, event.id, { format: "GROUP_KNOCKOUT", groupCount: 9, advancePerGroup: 1 }), /จำนวนสาย/);

  // edit a fixture: set teams/time/venue
  const m = ko6.find((x) => !x.isBye)!;
  const teams = ws!.entries.slice(0, 2);
  await updateMatch(admin, m.id, {
    round: m.round, homeEntryId: teams[0].id, awayEntryId: teams[1].id, homeLabel: null, awayLabel: null,
    scheduledAt: new Date("2027-01-20T09:00:00+07:00"), venue: "สนามกีฬากลาง", note: null,
  });
  const edited = await prisma.match.findUniqueOrThrow({ where: { id: m.id } });
  assert.equal(edited.homeEntryId, teams[0].id);
  assert.equal(edited.venue, "สนามกีฬากลาง");

  // manual mode: organiser-defined stage + match
  await generateCompetition(admin, event.id, { format: "MANUAL" });
  const stage = await createStage(admin, event.id, { name: "รอบคัดเลือก", kind: "CUSTOM", scheduledAt: null, venue: null });
  await createMatch(admin, stage.id, { round: 1, homeEntryId: teams[0].id, awayEntryId: teams[1].id, homeLabel: null, awayLabel: null, scheduledAt: null, venue: "โรงยิม 1", note: null });
  await createMatch(admin, stage.id, { round: 2, homeEntryId: null, awayEntryId: null, homeLabel: "ผู้ชนะคู่ที่ 1", awayLabel: "ทีมวาง", scheduledAt: null, venue: null, note: null });
  const manual = await getCompetitionWorkspace(event.id);
  assert.equal(manual!.competition!.format, "MANUAL");
  assert.deepEqual(manual!.competition!.stages[0].matches.map((x) => x.matchNo), [1, 2]);

  // ranking on a judged sport
  const contest = await tempEvent("SP021");
  await generateCompetition(admin, contest.id, { format: "RANKING" });
  await drawAll(admin, contest.id);
  const cws = await getCompetitionWorkspace(contest.id);
  assert.equal(cws!.competition!.stages[0].participants.filter((p) => p.entryId).length, cws!.entries.length, "all teams drawn into ranking order");

  // last two teams: drawing the second-to-last fills the final position automatically
  const koEvent = await tempEvent("SP005");
  await generateCompetition(admin, koEvent.id, { format: "KNOCKOUT" });
  const slots = await prisma.stageParticipant.count({ where: { stage: { competition: { sportEventId: koEvent.id } } } });
  for (let i = 0; i < slots - 2; i++) assert.equal((await drawNext(admin, koEvent.id)).autoFilled, null, "no auto-fill before the last two");
  const last = await drawNext(admin, koEvent.id);
  assert.ok(last.autoFilled && last.autoFilled.entryId !== last.entryId, "final team placed automatically");
  assert.equal(last.remaining, 0);
  await assert.rejects(drawNext(admin, koEvent.id), /ครบทุกตำแหน่ง/);
  await deleteCompetition(admin, koEvent.id);

  // seeded teams: seeds get random seed positions (position 1 of each group), then normal draw
  const seedEvent = { ...(await tempEvent("SP007")), entries: [] as { id: string }[] };
  seedEvent.entries = await prisma.universitySportEntry.findMany({ where: { sportEventId: seedEvent.id }, select: { id: true }, orderBy: { createdAt: "asc" } });
  await generateCompetition(admin, seedEvent.id, { format: "GROUP_KNOCKOUT", groupCount: 3, advancePerGroup: 2 });
  const seedTeams = seedEvent.entries.slice(0, 3).map((e) => e.id);
  await assert.rejects(setSeeds(admin, seedEvent.id, seedEvent.entries.slice(0, 4).map((e) => e.id)), /ไม่เกิน 3/, "max one seed per group");
  await setSeeds(admin, seedEvent.id, seedTeams);
  const s1 = await drawNext(admin, seedEvent.id);
  assert.equal(s1.mode, "seed");
  assert.equal(s1.entryId, seedTeams[0], "first seed drawn first");
  assert.equal(s1.targetId, s1.slotCode, "wheel targets a position in seed mode");
  const s2 = await drawNext(admin, seedEvent.id);
  assert.equal(s2.mode, "seed");
  assert.ok(s2.autoFilled && s2.autoFilled.entryId === seedTeams[2], "last seed auto-placed");
  const seedSlots = await prisma.stageParticipant.findMany({ where: { stage: { competition: { sportEventId: seedEvent.id } }, entryId: { in: seedTeams } }, select: { code: true } });
  assert.deepEqual(seedSlots.map((x) => x.code).sort(), ["A1", "B1", "C1"], "seeds in different groups at position 1");
  await assert.rejects(setSeeds(admin, seedEvent.id, []), /เริ่มจับสลากแล้ว/, "seeds locked once drawing started");
  const s3 = await drawNext(admin, seedEvent.id);
  assert.equal(s3.mode, "team", "after seeds the normal draw continues");
  assert.ok(!seedTeams.includes(s3.entryId));
  // regenerate keeps seeds when the new format still supports them
  await generateCompetition(admin, seedEvent.id, { format: "KNOCKOUT" });
  assert.equal(await prisma.competitionSeed.count({ where: { competition: { sportEventId: seedEvent.id } } }), 3);
  await drawNext(admin, seedEvent.id);
  await drawNext(admin, seedEvent.id);
  const koSeeds = await prisma.stageParticipant.findMany({ where: { stage: { competition: { sportEventId: seedEvent.id } }, entryId: { in: seedTeams } }, select: { code: true } });
  assert.deepEqual(koSeeds.map((x) => x.code).sort(), ["1", "2", "3"], "knockout seeds take bracket seed positions");
  await deleteCompetition(admin, seedEvent.id);

  // save (lock) programme
  await confirmCompetition(admin, event.id); // manual programme with matches can be saved
  await unconfirmCompetition(admin, event.id);
  await confirmCompetition(admin, contest.id);
  await assert.rejects(confirmCompetition(admin, contest.id), /บันทึกไว้แล้ว/);
  await assert.rejects(resetDraw(admin, contest.id), /บันทึกแล้ว/, "draw locked after save");
  await assert.rejects(generateCompetition(admin, contest.id, { format: "RANKING" }), /บันทึกแล้ว/, "regenerate locked after save");
  const saved = await listConfirmedSchedules();
  assert.ok(saved.some((sp) => sp.events.some((e) => e.id === contest.id)), "saved programme listed in schedule menu");
  await unconfirmCompetition(admin, contest.id);
  assert.ok(!(await listConfirmedSchedules()).some((sp) => sp.events.some((e) => e.id === contest.id)), "unsaved programme leaves the schedule");

  // an incompletely drawn programme cannot be saved
  await generateCompetition(admin, contest.id, { format: "RANKING" });
  await assert.rejects(confirmCompetition(admin, contest.id), /ยังจับสลากไม่ครบ/);

  // cleanup
  await deleteCompetition(admin, event.id);
  await deleteCompetition(admin, contest.id);
  assert.equal(await prisma.competition.count({ where: { sportEventId: { in: [event.id, contest.id] } } }), 0);
  await dropTempEvents();
  console.log("ALL CHECKS PASSED");
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => dropTempEvents().finally(() => prisma.$disconnect()));
