/**
 * Integration self-check of live scoring against the dev DB (needs `npm run db:test-data`).
 * Run: node --conditions=react-server --import tsx tests/livescore.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { autoScheduleEvent, confirmCompetition, drawAll, generateCompetition, updateEventRules, updateMatchSchedule } from "@/services/admin/competition.service";
import { saveMatchScore, saveRankingScores, setScorerAssignments } from "@/services/livescore.service";
import { getLiveBoard, getLiveEvent, getLiveTable, getLiveVersion } from "@/services/live.service";
import { defaultRules } from "@/lib/competition/match-rules";

import { dropTempEvents, tempEvent } from "./temp-event";

const freeEvent = (code: string) => tempEvent(code);

async function main() {
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  const scorerUser = await prisma.user.create({ data: { username: `ls-test-${Date.now()}`, displayName: "Livescore test", role: "LIVESCORE", passwordHash: "x" } });
  const scorer = { id: scorerUser.id, role: "LIVESCORE" } as SessionUser;
  const eventIds: string[] = [];
  try {
    // ── SETS knockout: winner advances, draws rejected, locked once the next match starts
    const vb = await freeEvent("SP003");
    eventIds.push(vb.id);
    assert.equal(vb.scoringType, "SETS");
    await generateCompetition(admin, vb.id, { format: "KNOCKOUT" });
    await drawAll(admin, vb.id);
    const r1 = await prisma.match.findMany({ where: { competition: { sportEventId: vb.id }, round: 1, isBye: false, nextMatchId: { not: null } }, orderBy: { matchNo: "asc" } });
    await assert.rejects(saveMatchScore(admin, r1[0].id, { home: 0, away: 0, status: "LIVE" }), /ยังไม่ได้บันทึก/, "needs a saved programme");
    await confirmCompetition(admin, vb.id);
    await assert.rejects(saveMatchScore(scorer, r1[0].id, { home: 0, away: 0, status: "LIVE" }), /ไม่ได้รับมอบหมาย/, "scorer limited to assigned events");
    await setScorerAssignments(admin, scorer.id, [vb.id]);

    const m = r1[0];
    const live = await saveMatchScore(scorer, m.id, { home: 0, away: 0, sets: [[25, 20], [10, 12]], status: "LIVE" });
    assert.deepEqual([live.homeScore, live.awayScore], [1, 0], "set in play not counted");
    await assert.rejects(saveMatchScore(scorer, m.id, { home: 0, away: 0, sets: [[25, 20], [20, 25]], status: "FINISHED" }), /ต้องมีผู้ชนะ/);
    const fin = await saveMatchScore(scorer, m.id, { home: 0, away: 0, sets: [[25, 20], [20, 25], [15, 10]], status: "FINISHED" });
    assert.equal(fin.winnerEntryId, m.homeEntryId);
    let next = await prisma.match.findUniqueOrThrow({ where: { id: m.nextMatchId! } });
    assert.equal(m.nextSlot === "HOME" ? next.homeEntryId : next.awayEntryId, m.homeEntryId, "winner moved to next match");
    // a confirmed result can only be corrected by an admin
    await assert.rejects(saveMatchScore(scorer, m.id, { home: 0, away: 0, status: "LIVE" }), /ผู้ดูแลระบบ/);
    // correction while the next match has not started: the next match follows
    await saveMatchScore(admin, m.id, { home: 0, away: 0, sets: [[20, 25], [20, 25]], status: "FINISHED" });
    next = await prisma.match.findUniqueOrThrow({ where: { id: m.nextMatchId! } });
    assert.equal(m.nextSlot === "HOME" ? next.homeEntryId : next.awayEntryId, m.awayEntryId, "corrected winner moved");
    const detail = (await prisma.match.findUniqueOrThrow({ where: { id: m.id } })).scoreDetail as { sets: number[][] };
    assert.equal(detail.sets.length, 2);
    if (next.homeEntryId && next.awayEntryId) {
      await saveMatchScore(admin, next.id, { home: 0, away: 0, sets: [[1, 0]], status: "LIVE" });
      await assert.rejects(saveMatchScore(admin, m.id, { home: 0, away: 0, status: "LIVE" }), /เริ่มแข่งแล้ว/, "winner locked once next match started");
    }

    // ── walkover (needs FINISHED) and a late-arrival forfeit set
    const wo = r1[1];
    await assert.rejects(saveMatchScore(admin, wo.id, { home: 0, away: 0, walkover: "AWAY", status: "LIVE" }), /ชนะบาย/);
    const woFin = await saveMatchScore(admin, wo.id, { home: 0, away: 0, walkover: "AWAY", status: "FINISHED" });
    assert.deepEqual([woFin.homeScore, woFin.winnerEntryId], [0, wo.awayEntryId], "W.O. winner"); assert.ok(woFin.awayScore > 0);
    const woNext = await prisma.match.findUniqueOrThrow({ where: { id: wo.nextMatchId! } });
    assert.equal(wo.nextSlot === "HOME" ? woNext.homeEntryId : woNext.awayEntryId, wo.awayEntryId, "W.O. winner advances");
    const late = await saveMatchScore(admin, wo.id, { home: 0, away: 0, sets: [[1, 0], [25, 10], [0, 0]], forfeits: [0], status: "LIVE" });
    const lateDetail = (await prisma.match.findUniqueOrThrow({ where: { id: wo.id } })).scoreDetail as { forfeits?: number[]; walkover?: string };
    assert.deepEqual([late.homeScore, lateDetail.forfeits, lateDetail.walkover], [2, [0], undefined], "reopen clears W.O., forfeit set counts");

    // ── GOALS group+knockout: a finished group fills A1/A2 in the knockout; penalties decide knockout draws
    const fs = await freeEvent("SP007");
    eventIds.push(fs.id);
    assert.equal(fs.scoringType, "GOALS");
    await generateCompetition(admin, fs.id, { format: "GROUP_KNOCKOUT", groupCount: 2, advancePerGroup: 2 });
    await drawAll(admin, fs.id);
    await confirmCompetition(admin, fs.id);
    const groupA = await prisma.competitionStage.findFirstOrThrow({ where: { competition: { sportEventId: fs.id }, kind: "GROUP" }, orderBy: { sortOrder: "asc" }, include: { matches: true, participants: true } });
    for (const [i, gm] of groupA.matches.entries()) {
      await saveMatchScore(admin, gm.id, { home: i % 3, away: 1, period: "ครึ่งหลัง", status: "FINISHED" });
    }
    const ko = await prisma.match.findMany({ where: { competition: { sportEventId: fs.id }, stage: { kind: "KNOCKOUT" }, OR: [{ homeLabel: { in: ["A1", "A2"] } }, { awayLabel: { in: ["A1", "A2"] } }] } });
    const ev = await getLiveEvent(fs.id);
    const table = ev!.stages.find((s) => s.id === groupA.id)!.table!;
    for (const k of ko) {
      if (k.homeLabel === "A1") assert.equal(k.homeEntryId, table[0].entryId, "A1 filled from standings");
      if (k.awayLabel === "A2") assert.equal(k.awayEntryId, table[1].entryId, "A2 filled from standings");
    }
    // reopening a group match clears those knockout places again
    await saveMatchScore(admin, groupA.matches[0].id, { home: 0, away: 1, status: "LIVE" });
    assert.ok((await prisma.match.findMany({ where: { id: { in: ko.map((k) => k.id) } } })).every((k) => (k.homeLabel?.startsWith("A") ? k.homeEntryId : k.awayEntryId) === null));
    await saveMatchScore(admin, groupA.matches[0].id, { home: 0, away: 1, status: "FINISHED" });
    const koMatch = (await prisma.match.findFirstOrThrow({ where: { id: ko[0].id } }));
    if (koMatch.homeEntryId && koMatch.awayEntryId) {
      await assert.rejects(saveMatchScore(admin, koMatch.id, { home: 1, away: 1, status: "FINISHED" }), /ดวลจุดโทษ/);
      const pk = await saveMatchScore(admin, koMatch.id, { home: 1, away: 1, pens: [3, 4], status: "FINISHED" });
      assert.equal(pk.winnerEntryId, koMatch.awayEntryId, "penalties decide");
    }

    // ── Goals/cards, match clock, scheduling from rules, live table
    const futsalMatch = await prisma.match.findFirstOrThrow({ where: { competition: { sportEventId: fs.id }, stage: { kind: "GROUP" }, status: "SCHEDULED", homeEntryId: { not: null } } });
    let g = await saveMatchScore(admin, futsalMatch.id, { home: 0, away: 0, period: "ครึ่งแรก", status: "LIVE" });
    assert.ok(g.periodStartedAt, "clock starts with the first half");
    g = await saveMatchScore(admin, futsalMatch.id, { home: 1, away: 0, period: "ครึ่งแรก", status: "LIVE", event: { add: { type: "GOAL", side: "HOME", player: "#9 ทดสอบ" } } });
    assert.equal(g.events.length, 1);
    assert.equal(g.events[0].minute, 1, "minute from the running clock");
    g = await saveMatchScore(admin, futsalMatch.id, { home: 1, away: 0, period: "ครึ่งแรก", status: "LIVE", event: { add: { type: "YELLOW_CARD", side: "AWAY", minute: 12 } } });
    g = await saveMatchScore(admin, futsalMatch.id, { home: 1, away: 1, period: "ครึ่งแรก", status: "LIVE", event: { add: { type: "GOAL", side: "AWAY", minute: 15 } } });
    g = await saveMatchScore(admin, futsalMatch.id, { home: 1, away: 0, period: "พักครึ่ง", status: "LIVE", event: { removeLastGoal: "AWAY" } });
    assert.deepEqual(g.events.map((e) => e.type), ["GOAL", "YELLOW_CARD"], "goal removed, card kept");
    assert.equal(g.periodStartedAt, null, "clock stops at half time");
    await assert.rejects(saveMatchScore(admin, r1[1]?.id ?? m.id, { home: 0, away: 0, sets: [[1, 0]], status: "LIVE", event: { add: { type: "RED_CARD", side: "HOME" } } }), /เฉพาะกีฬาประเภทนับประตู|ยืนยันจบแล้ว|เริ่มแข่งแล้ว|ไม่ทราบทีม/);

    await updateEventRules(admin, fs.id, { ...defaultRules("SP007"), periodMinutes: 25 });
    const planned = await autoScheduleEvent(admin, fs.id, { start: new Date("2027-01-20T09:00:00+07:00"), courts: 2, bufferMinutes: 10, venue: "สนามฟุตซอล", onlyEmpty: false });
    assert.equal(planned.slot, 25 * 2 + 10 + 10, "2x25 + 10 break + 10 buffer");
    const timed = await prisma.match.findMany({ where: { competition: { sportEventId: fs.id }, status: "SCHEDULED", isBye: false }, orderBy: [{ stage: { sortOrder: "asc" } }, { round: "asc" }, { matchNo: "asc" }] });
    assert.equal(timed[0].scheduledAt!.getTime(), timed[1].scheduledAt!.getTime(), "two courts in parallel");
    assert.equal(timed[2].scheduledAt!.getTime() - timed[0].scheduledAt!.getTime(), planned.slot * 60_000);
    assert.notEqual(timed[0].venue, timed[1].venue);
    await updateMatchSchedule(admin, futsalMatch.id, { scheduledAt: new Date("2027-01-20T08:00:00+07:00"), venue: "โรงยิม" });
    const liveTable = await getLiveTable("2027-01-20", {});
    const row = liveTable.groups.find((x) => x.event.id === fs.id)!.matches.find((x) => x.id === futsalMatch.id)!;
    assert.equal(row.events.length, 2, "events in live table");
    assert.ok((await getLiveTable("2027-01-20", { liveOnly: true })).groups.every((x) => x.matches.every((mm) => mm.status === "LIVE")));

    // ── Ranking (higher is better)
    const contest = await freeEvent("SP021");
    eventIds.push(contest.id);
    await generateCompetition(admin, contest.id, { format: "RANKING" });
    await drawAll(admin, contest.id);
    await confirmCompetition(admin, contest.id);
    const stage = await prisma.competitionStage.findFirstOrThrow({ where: { competition: { sportEventId: contest.id } }, include: { participants: { orderBy: { seed: "asc" } } } });
    const [p1, p2, p3] = stage.participants;
    await assert.rejects(saveRankingScores(admin, stage.id, new Map([[p1.id, "abc"]]), "LIVE"), /ไม่ถูกต้อง/);
    const v0 = await getLiveVersion();
    await saveRankingScores(admin, stage.id, new Map([[p1.id, "88.5"], [p2.id, "92"], [p3.id, "88.5"]]), "LIVE");
    assert.notEqual(await getLiveVersion(), v0, "version changes on update");
    const ranks = await prisma.stageParticipant.findMany({ where: { id: { in: [p1.id, p2.id, p3.id] } } });
    assert.deepEqual(Object.fromEntries(ranks.map((r) => [r.id, r.rank])), { [p1.id]: 2, [p2.id]: 1, [p3.id]: 2 });
    const board = await getLiveBoard(undefined);
    assert.ok(board.liveStages.some((s) => s.id === stage.id), "live ranking session on the board");
    assert.ok(board.recent.some((x) => x.id === m.id), "finished match in recent results");

    console.log("ALL CHECKS PASSED");
  } finally {
    // cleanup (test data only)
    await prisma.competition.deleteMany({ where: { sportEventId: { in: eventIds } } });
    await dropTempEvents();
    await prisma.auditLog.deleteMany({ where: { userId: scorerUser.id } });
    await prisma.user.delete({ where: { id: scorerUser.id } });
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
