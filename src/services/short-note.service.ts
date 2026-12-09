import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { UserFacingError } from "@/lib/action-result";

const log = createLogger("ShortNoteService");

export const NOTE_MAX_LENGTH = 5000;
export const NOTES_PER_USER = 100;

const SELECT = { id: true, content: true, updatedAt: true } as const;

export interface NoteView {
  id: string;
  content: string;
  updatedAt: string;
}

const toView = (n: { id: string; content: string; updatedAt: Date }): NoteView => ({ ...n, updatedAt: n.updatedAt.toISOString() });

export async function listMyNotes(userId: string): Promise<NoteView[]> {
  log.start("listMyNotes", { userId });
  const notes = await prisma.shortNote.findMany({ where: { userId }, select: SELECT, orderBy: { updatedAt: "desc" } });
  log.end("listMyNotes", { count: notes.length });
  return notes.map(toView);
}

export async function createNote(userId: string, content = ""): Promise<NoteView> {
  log.start("createNote", { userId, length: content.length });
  if ((await prisma.shortNote.count({ where: { userId } })) >= NOTES_PER_USER) {
    throw new UserFacingError(`บันทึกได้สูงสุด ${NOTES_PER_USER} โน้ต กรุณาลบโน้ตที่ไม่ใช้แล้วก่อน`);
  }
  // Set timestamps explicitly: the DB column default is server-local time, Prisma writes UTC.
  const now = new Date();
  const note = await prisma.shortNote.create({ data: { userId, content, createdAt: now, updatedAt: now }, select: SELECT });
  log.end("createNote", { id: note.id });
  return toView(note);
}

export async function updateNote(userId: string, id: string, content: string): Promise<NoteView> {
  log.start("updateNote", { userId, id, length: content.length });
  const { count } = await prisma.shortNote.updateMany({ where: { id, userId }, data: { content } });
  if (count === 0) throw new UserFacingError("ไม่พบโน้ตนี้ อาจถูกลบไปแล้ว");
  const note = await prisma.shortNote.findUniqueOrThrow({ where: { id }, select: SELECT });
  log.end("updateNote", { id });
  return toView(note);
}

export async function deleteNote(userId: string, id: string): Promise<void> {
  log.start("deleteNote", { userId, id });
  const { count } = await prisma.shortNote.deleteMany({ where: { id, userId } });
  log.end("deleteNote", { id, deleted: count });
}
