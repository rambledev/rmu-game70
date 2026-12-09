/**
 * Stream links: set / clear on a fixture and a ranking round, audited, shown in the live table.
 * Run: node --conditions=react-server --import tsx tests/stream.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { setStreamUrl, getStreamBoard } from "@/services/admin/stream.service";
import { getLiveTable } from "@/services/live.service";

async function main() {
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  const m = await prisma.match.findFirstOrThrow({ where: { isBye: false, scheduledAt: { not: null }, competition: { confirmedAt: { not: null } } }, select: { id: true, streamUrl: true, scheduledAt: true, competition: { select: { sportEvent: { select: { sportId: true } } } } } });
  const st = await prisma.competitionStage.findFirstOrThrow({ where: { matches: { none: {} }, competition: { confirmedAt: { not: null } } }, select: { id: true, streamUrl: true } });
  const url = "https://www.youtube.com/live/test-stream";
  try {
    await setStreamUrl(admin, "match", m.id, url);
    await setStreamUrl(admin, "stage", st.id, "https://www.facebook.com/x/videos/1");
    const day = m.scheduledAt!.toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
    const live = await getLiveTable(day, { sportId: m.competition.sportEvent.sportId });
    assert.equal(live.groups.flatMap((g) => g.matches).find((x) => x.id === m.id)?.streamUrl, url, "link shown on /live");
    const board = await getStreamBoard(m.competition.sportEvent.sportId, null);
    assert.ok(board.some((e) => e.competition?.stages.some((s) => s.matches.some((x) => x.id === m.id && x.streamUrl === url))), "link listed in admin board");
    await setStreamUrl(admin, "match", m.id, null);
    assert.equal((await prisma.match.findUniqueOrThrow({ where: { id: m.id } })).streamUrl, null);
    assert.ok(await prisma.auditLog.findFirst({ where: { action: "STREAM_LINK_REMOVED", entityId: m.id } }));
    await assert.rejects(setStreamUrl(admin, "match", "00000000-0000-4000-8000-000000000000", url), /ไม่พบคู่การแข่งขัน/);
    console.log("stream flow OK");
  } finally {
    await prisma.match.update({ where: { id: m.id }, data: { streamUrl: m.streamUrl } });
    await prisma.competitionStage.update({ where: { id: st.id }, data: { streamUrl: st.streamUrl } });
    await prisma.auditLog.deleteMany({ where: { action: { in: ["STREAM_LINK_SET", "STREAM_LINK_REMOVED"] }, entityId: { in: [m.id, st.id] }, userId: admin.id } });
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
