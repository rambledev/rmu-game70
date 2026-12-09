"use server";

import { z } from "zod";
import { createLogger } from "@/lib/logger";
import { requireUser } from "@/lib/auth";
import { fail, fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { uuidSchema } from "@/lib/validations/common";
import { createNote, deleteNote, listMyNotes, NOTE_MAX_LENGTH, updateNote, type NoteView } from "@/services/short-note.service";

const log = createLogger("ShortNoteActions");

const contentSchema = z.string().max(NOTE_MAX_LENGTH, `โน้ตยาวได้ไม่เกิน ${NOTE_MAX_LENGTH} ตัวอักษร`);

async function guarded<T>(name: string, ctx: Record<string, unknown>, fn: (userId: string) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const user = await requireUser();
  log.start(name, { userId: user.id, ...ctx });
  try {
    const result = await fn(user.id);
    log.end(name, { ok: result.ok });
    return result;
  } catch (error) {
    rethrowIfNextError(error);
    log.error(name, "failed", { error, ...ctx });
    return toActionError(error);
  }
}

export async function listNotesAction(): Promise<ActionResult<NoteView[]>> {
  return guarded("listNotesAction", {}, async (userId) => ok("", await listMyNotes(userId)));
}

export async function createNoteAction(): Promise<ActionResult<NoteView>> {
  return guarded("createNoteAction", {}, async (userId) => ok("เพิ่มโน้ตแล้ว", await createNote(userId)));
}

export async function updateNoteAction(id: string, content: unknown): Promise<ActionResult<NoteView>> {
  return guarded("updateNoteAction", { id }, async (userId) => {
    if (!uuidSchema.safeParse(id).success) return fail("ไม่พบโน้ตนี้");
    const parsed = contentSchema.safeParse(content);
    if (!parsed.success) return fromZodError(parsed.error, parsed.error.issues[0].message);
    return ok("บันทึกแล้ว", await updateNote(userId, id, parsed.data));
  });
}

export async function deleteNoteAction(id: string): Promise<ActionResult> {
  return guarded("deleteNoteAction", { id }, async (userId) => {
    if (!uuidSchema.safeParse(id).success) return fail("ไม่พบโน้ตนี้");
    await deleteNote(userId, id);
    return ok("ลบโน้ตแล้ว");
  });
}
