"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createLogger } from "@/lib/logger";
import { requireUniversity } from "@/lib/auth";
import { fail, fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { uuidSchema } from "@/lib/validations/common";
import { saveSportSelection, submitEntries } from "@/services/entry.service";

const log = createLogger("RegistrationActions");

/** 5.4 — save which events of a sport the university enters. sportId is bound server-side. */
export async function saveSportSelectionAction(sportId: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  log.start("saveSportSelectionAction", { sportId });
  const ctx = await requireUniversity();
  const parsed = z
    .object({ sportId: uuidSchema, eventIds: z.array(uuidSchema).max(100) })
    .safeParse({ sportId, eventIds: formData.getAll("eventIds").filter((v) => typeof v === "string") });
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    const result = await saveSportSelection(ctx, parsed.data.sportId, parsed.data.eventIds);
    revalidatePath("/backend/sports");
    revalidatePath(`/backend/sports/${sportId}`);
    log.end("saveSportSelectionAction", result);
    if (result.created === 0 && result.withdrawn === 0) return ok("ไม่มีการเปลี่ยนแปลงรายการ");
    const parts = [result.created ? `เพิ่ม ${result.created} รายการ` : "", result.withdrawn ? `ยกเลิก ${result.withdrawn} รายการ` : ""].filter(Boolean);
    return ok(`บันทึกรายการเรียบร้อยแล้ว (${parts.join(", ")})`);
  } catch (error) {
    rethrowIfNextError(error);
    log.error("saveSportSelectionAction", "failed", { error, sportId });
    return toActionError(error);
  }
}

/** 5.7 — submit selected entries for review. */
export async function submitEntriesAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  log.start("submitEntriesAction");
  const ctx = await requireUniversity();
  const ids = formData.getAll("entryIds").filter((v): v is string => typeof v === "string");
  const parsed = z.array(uuidSchema).min(1, "กรุณาเลือกรายการที่ต้องการส่ง").max(200).safeParse(ids);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "กรุณาเลือกรายการที่ต้องการส่ง");
  try {
    const count = await submitEntries(ctx, parsed.data);
    revalidatePath("/backend/submissions");
    revalidatePath("/backend/dashboard");
    log.end("submitEntriesAction", { count });
    return ok(`ส่งรายการเพื่อตรวจสอบเรียบร้อยแล้ว ${count} รายการ`);
  } catch (error) {
    rethrowIfNextError(error);
    log.error("submitEntriesAction", "failed", { error });
    return toActionError(error);
  }
}
