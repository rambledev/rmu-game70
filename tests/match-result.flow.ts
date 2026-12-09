/**
 * End-to-end check of the Match Result workflow against the dev DB (needs `npm run db:test-data`).
 * Run: node --conditions=react-server --import tsx tests/match-result.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { confirmCompetition, drawAll, generateCompetition } from "@/services/admin/competition.service";
import { saveMatchScore, saveRankingScores } from "@/services/livescore.service";
import {
  addResultPhoto, approveMatchResult, createMatchResult, getMediaForViewer, getMatchResult, listPublishedResults, publishMatchResult, refreshResultScore,
  requestRevision, saveResultGraphic, submitMatchResult, updateResultText,
} from "@/services/match-result.service";
import { GRAPHIC_SIZES, scoreKey, scoreText } from "@/lib/competition/result-snapshot";

const jpeg = (name: string) => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1])], name, { type: "image/jpeg" });
import { dropTempEvents, tempEvent } from "./temp-event";

const freeEvent = (code: string) => tempEvent(code);

async function main() {
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  const editorUser = await prisma.user.create({ data: { username: `mr-test-${Date.now()}`, displayName: "Result editor test", role: "RESULT_EDITOR", passwordHash: "x" } });
  const editor = { id: editorUser.id, role: "RESULT_EDITOR" } as SessionUser;
  const scorer = { id: adminUser.id, role: "LIVESCORE" } as SessionUser;
  const eventIds: string[] = [];
  const resultIds: string[] = [];
  try {
    // Volleyball (sets): round-robin so every fixture has both teams
    const vb = await freeEvent("SP003");
    eventIds.push(vb.id);
    await generateCompetition(admin, vb.id, { format: "ROUND_ROBIN" });
    await drawAll(admin, vb.id);
    await confirmCompetition(admin, vb.id);
    const [m] = await prisma.match.findMany({ where: { competition: { sportEventId: vb.id }, isBye: false }, orderBy: { matchNo: "asc" }, take: 1 });

    // 1. not finished → cannot create
    await assert.rejects(createMatchResult(editor, { matchId: m.id }), /ยังไม่จบ/);
    await saveMatchScore(admin, m.id, { home: 0, away: 0, sets: [[25, 20], [10, 5]], status: "LIVE" });
    await assert.rejects(createMatchResult(editor, { matchId: m.id }), /ยังไม่จบ/, "live match still blocked");
    // 2. confirmed finish → can create; 3/4. score equals stored result incl. every set
    await saveMatchScore(admin, m.id, { home: 0, away: 0, sets: [[25, 20], [18, 25], [15, 9]], status: "FINISHED" });
    await assert.rejects(createMatchResult(scorer, { matchId: m.id }), /ไม่มีสิทธิ์/, "scorekeeper cannot create results");
    const r = await createMatchResult(editor, { matchId: m.id });
    resultIds.push(r.id);
    const view = await getMatchResult(r.id);
    const stored = await prisma.match.findUniqueOrThrow({ where: { id: m.id } });
    assert.deepEqual([view!.snapshot.homeScore, view!.snapshot.awayScore], [stored.homeScore, stored.awayScore]);
    assert.deepEqual(scoreText(view!.snapshot).details.map((d) => d.value), ["25 – 20", "18 – 25", "15 – 9"]);
    // 13. one main result per match
    await assert.rejects(createMatchResult(admin, { matchId: m.id }), /มี Match Result แล้ว/);

    // 8. photos + graphics; text change drops posters
    await assert.rejects(addResultPhoto(editor, r.id, new File([new Uint8Array([1, 2, 3, 4])], "x.gif"), "TEAM"), /รองรับเฉพาะ/, "MIME checked by content");
    await addResultPhoto(editor, r.id, jpeg("team.jpg"), "TEAM");
    const key = scoreKey(view!.snapshot);
    await assert.rejects(saveResultGraphic(editor, r.id, "1080x1080", jpeg("g.jpg"), "stale"), /ไม่ตรง/, "poster must be drawn from the current score");
    await assert.rejects(submitMatchResult(editor, r.id), /ครบทุกขนาด/);
    for (const s of GRAPHIC_SIZES) await saveResultGraphic(editor, r.id, s, jpeg(`${s}.jpg`), key);
    await updateResultText(editor, r.id, { headline: "ชนะ 2-1 เซต", caption: null });
    assert.equal(await prisma.matchResultMedia.count({ where: { resultId: r.id, kind: "GRAPHIC" } }), 0, "text change requires new posters");
    for (const s of GRAPHIC_SIZES) await saveResultGraphic(editor, r.id, s, jpeg(`${s}.jpg`), key);

    // 10. permissions + 11. not public before publish
    await submitMatchResult(editor, r.id);
    await assert.rejects(approveMatchResult(editor, r.id), /เฉพาะผู้ดูแล/);
    await assert.rejects(publishMatchResult(admin, r.id), /สถานะปัจจุบัน/, "cannot publish before approval");
    const graphic = await prisma.matchResultMedia.findFirstOrThrow({ where: { resultId: r.id, kind: "GRAPHIC" } });
    assert.equal(await getMediaForViewer(null, graphic.id), null, "unpublished media hidden from public");
    assert.ok(!(await listPublishedResults({})).some((x) => x.id === r.id));
    await approveMatchResult(admin, r.id);
    assert.ok(!(await listPublishedResults({})).some((x) => x.id === r.id), "approved but not published stays hidden");
    await publishMatchResult(admin, r.id);
    assert.ok((await listPublishedResults({})).some((x) => x.id === r.id), "published result listed");
    assert.ok((await getMediaForViewer(null, graphic.id))?.public, "published poster public");

    // 12. official correction → unpublished, flagged, must refresh + regenerate
    await saveMatchScore(admin, m.id, { home: 0, away: 0, sets: [[25, 20], [18, 25]], status: "LIVE" });
    let after = await getMatchResult(r.id);
    assert.equal(after!.status, "REVISION_REQUIRED");
    assert.ok(after!.scoreChanged && after!.publishedAt === null);
    assert.ok(!(await listPublishedResults({})).some((x) => x.id === r.id), "corrected result leaves the public site");
    await assert.rejects(refreshResultScore(editor, r.id), /เปิดแก้ไขผล/, "cannot refresh while match reopened");
    await saveMatchScore(admin, m.id, { home: 0, away: 0, sets: [[25, 20], [18, 25], [9, 15]], status: "FINISHED" });
    await assert.rejects(submitMatchResult(editor, r.id), /ดึงคะแนนล่าสุด/);
    await refreshResultScore(editor, r.id);
    after = await getMatchResult(r.id);
    assert.equal(after!.snapshot.winner, "AWAY", "new official winner");
    assert.equal(after!.media.filter((x) => x.kind === "GRAPHIC").length, 0);
    for (const s of GRAPHIC_SIZES) await saveResultGraphic(editor, r.id, s, jpeg(`${s}.jpg`), scoreKey(after!.snapshot));
    await submitMatchResult(editor, r.id);
    await requestRevision(admin, r.id, "แก้คำบรรยาย");
    assert.equal((await getMatchResult(r.id))!.status, "REVISION_REQUIRED");
    const audit = await prisma.auditLog.findMany({ where: { entityType: "MatchResult", entityId: r.id }, select: { action: true } });
    for (const a of ["MATCH_RESULT_CREATED", "MATCH_RESULT_APPROVED", "MATCH_RESULT_PUBLISHED", "MATCH_RESULT_SCORE_CHANGED", "MATCH_RESULT_SCORE_REFRESHED"]) {
      assert.ok(audit.some((x) => x.action === a), `audit ${a}`);
    }

    // 6. football goals + 7. golf strokes
    const fb = await freeEvent("SP002");
    eventIds.push(fb.id);
    await generateCompetition(admin, fb.id, { format: "ROUND_ROBIN" });
    await drawAll(admin, fb.id);
    await confirmCompetition(admin, fb.id);
    const fm = await prisma.match.findFirstOrThrow({ where: { competition: { sportEventId: fb.id }, isBye: false } });
    await saveMatchScore(admin, fm.id, { home: 3, away: 1, status: "FINISHED" });
    const fr = await createMatchResult(editor, { matchId: fm.id });
    resultIds.push(fr.id);
    const ft = scoreText((await getMatchResult(fr.id))!.snapshot);
    assert.equal(ft.main, "3 – 1");
    assert.match(ft.outcome, /ชนะ/);

    const golf = await tempEvent("SP014");
    eventIds.push(golf.id);
    await generateCompetition(admin, golf.id, { format: "RANKING" });
    await drawAll(admin, golf.id);
    await confirmCompetition(admin, golf.id);
    const st = await prisma.competitionStage.findFirstOrThrow({ where: { competition: { sportEventId: golf.id } }, include: { participants: { orderBy: { seed: "asc" } } } });
    await saveRankingScores(admin, st.id, new Map([[st.participants[0].id, "74"], [st.participants[1].id, "70"]]), "LIVE");
    await assert.rejects(createMatchResult(editor, { stageId: st.id }), /ยังไม่จบ/);
    await saveRankingScores(admin, st.id, new Map([[st.participants[0].id, "74"], [st.participants[1].id, "70"]]), "FINISHED");
    const gr = await createMatchResult(editor, { stageId: st.id });
    resultIds.push(gr.id);
    const gs = (await getMatchResult(gr.id))!.snapshot;
    assert.deepEqual(gs.ranking!.slice(0, 2).map((x) => [x.rank, x.score]), [[1, "70"], [2, "74"]], "fewest strokes first");

    console.log("ALL CHECKS PASSED");
  } finally {
    const media = await prisma.matchResultMedia.findMany({ where: { resultId: { in: resultIds } }, select: { storageKey: true } });
    const { deleteUpload } = await import("@/lib/storage");
    for (const x of media) await deleteUpload(x.storageKey);
    await prisma.matchResult.deleteMany({ where: { id: { in: resultIds } } });
    await prisma.auditLog.deleteMany({ where: { OR: [{ entityType: "MatchResult", entityId: { in: resultIds } }, { userId: editorUser.id }] } });
    await prisma.competition.deleteMany({ where: { sportEventId: { in: eventIds } } });
    await dropTempEvents();
    await prisma.user.delete({ where: { id: editorUser.id } });
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
