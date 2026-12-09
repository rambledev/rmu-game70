/**
 * Checks ShortNote CRUD and per-user isolation against the dev DB.
 * Run: node --conditions=react-server --import tsx tests/short-note.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import { createNote, deleteNote, listMyNotes, updateNote } from "@/services/short-note.service";

async function main() {
  const stamp = Date.now();
  const [a, b] = await Promise.all(
    ["a", "b"].map((s) => prisma.user.create({ data: { username: `note-test-${s}-${stamp}`, displayName: "Note test", role: "LIVESCORE", passwordHash: "x" } })),
  );
  try {
    const n1 = await createNote(a.id);
    assert.equal(n1.content, "");
    const n2 = await createNote(a.id, "second");
    const edited = await updateNote(a.id, n1.id, "ไอเดีย: ทำป้ายสกอร์\nบรรทัดสอง");
    assert.equal(edited.content, "ไอเดีย: ทำป้ายสกอร์\nบรรทัดสอง");

    const list = await listMyNotes(a.id);
    assert.deepEqual(list.map((n) => n.id), [n1.id, n2.id], "most recently edited first");
    assert.equal((await listMyNotes(b.id)).length, 0, "notes are private");

    await assert.rejects(updateNote(b.id, n1.id, "hijack"), /ไม่พบโน้ต/);
    await deleteNote(b.id, n1.id);
    assert.equal((await listMyNotes(a.id)).length, 2, "other users cannot delete");

    await deleteNote(a.id, n2.id);
    assert.deepEqual((await listMyNotes(a.id)).map((n) => n.id), [n1.id]);
    console.log("short-note flow OK");
  } finally {
    await prisma.user.deleteMany({ where: { id: { in: [a.id, b.id] } } }); // cascades notes
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
