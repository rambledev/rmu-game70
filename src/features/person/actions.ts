"use server";

import { revalidatePath } from "next/cache";
import { createLogger } from "@/lib/logger";
import { requirePerson } from "@/lib/auth";
import { fail, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { uuidSchema } from "@/lib/validations/common";
import { addAthleteToEntry, removeAthleteFromEntry, submitManagedEntry } from "@/services/team-manager.service";

const log = createLogger("TeamManagerActions");

async function run(name: string, fn: () => Promise<string>): Promise<ActionResult> {
  log.start(name);
  try {
    const message = await fn();
    revalidatePath("/backend/team");
    log.end(name);
    return ok(message);
  } catch (error) {
    rethrowIfNextError(error);
    log.error(name, "failed", { error });
    return toActionError(error);
  }
}

export async function addTeamAthleteAction(entryId: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePerson("TEAM_MANAGER");
  const personId = uuidSchema.safeParse(formData.get("personId"));
  if (!uuidSchema.safeParse(entryId).success) return fail("ไม่พบรายการแข่งขัน");
  if (!personId.success) return fail("กรุณาเลือกนักกีฬา", { personId: ["กรุณาเลือกนักกีฬา"] });
  return run("addTeamAthleteAction", async () => {
    await addAthleteToEntry(ctx, entryId, personId.data);
    return "เพิ่มนักกีฬาในรายชื่อแล้ว";
  });
}

export async function removeTeamAthleteAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePerson("TEAM_MANAGER");
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return fail("ไม่พบรายชื่อนักกีฬา");
  return run("removeTeamAthleteAction", async () => {
    await removeAthleteFromEntry(ctx, id.data);
    return "นำนักกีฬาออกจากรายชื่อแล้ว";
  });
}

export async function submitTeamEntryAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePerson("TEAM_MANAGER");
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return fail("ไม่พบรายการแข่งขัน");
  return run("submitTeamEntryAction", async () => {
    await submitManagedEntry(ctx, id.data);
    return "ส่งรายชื่อนักกีฬาให้ส่วนกลางตรวจสอบแล้ว";
  });
}
