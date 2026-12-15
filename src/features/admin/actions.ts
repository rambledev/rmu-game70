"use server";

import { revalidatePath } from "next/cache";
import { createLogger } from "@/lib/logger";
import { requireAdmin } from "@/lib/auth";
import { fail, fromZodError, ok, rethrowIfNextError, toActionError, type ActionResult } from "@/lib/action-result";
import { formDataToObject, uuidSchema } from "@/lib/validations/common";
import { createUserSchema, reviewSchema, settingsSchema, sportEventSchema, sportSchema, universitySchema, venueSchema, eventMedalsSchema, coordinatorSchema, newsSchema } from "@/lib/validations/admin";
import { addCoordinator, removeCoordinator } from "@/services/admin/coordinator.service";
import { deleteVenue, saveVenue } from "@/services/admin/venue.service";
import { deleteNews, saveNews } from "@/services/admin/news.service";
import { getHomeShowMock, setHomeShowMock } from "@/lib/settings";
import { writeAudit } from "@/lib/audit";
import { setStreamUrl } from "@/services/admin/stream.service";
import { saveEventMedals } from "@/services/medal.service";
import { isStreamUrl } from "@/lib/stream";
import { createUser, resetUserPassword, saveUniversity, toggleUniversityActive, toggleUserStatus } from "@/services/admin/organization.service";
import { deleteEvent, deleteSport, saveEvent, saveSport, toggleEventOpen, toggleSportOpen } from "@/services/admin/sport-admin.service";
import { deleteDocumentAdmin, reviewRecords, type ReviewTarget } from "@/services/admin/review.service";
import { saveSettings } from "@/services/admin/report.service";

const log = createLogger("AdminActions");

type Redirect = { redirectTo: string };
export type Credentials = { username: string; password: string };

/** Runs an admin mutation with uniform auth, logging and error mapping. */
async function run<T>(name: string, fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  log.start(name);
  try {
    const result = await fn();
    log.end(name, { ok: result.ok });
    return result;
  } catch (error) {
    rethrowIfNextError(error);
    log.error(name, "failed", { error });
    return toActionError(error);
  }
}

const parseId = (v: unknown) => uuidSchema.safeParse(v);

// ─────────────── Universities ───────────────

export async function saveUniversityAction(id: string | null, _prev: unknown, formData: FormData): Promise<ActionResult<Redirect>> {
  const admin = await requireAdmin();
  return run("saveUniversityAction", async () => {
    if (id && !parseId(id).success) return fail("ไม่พบมหาวิทยาลัย");
    const parsed = universitySchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    await saveUniversity(admin, id, parsed.data);
    revalidatePath("/backend/admin/universities");
    return ok(id ? "บันทึกข้อมูลมหาวิทยาลัยเรียบร้อยแล้ว" : "เพิ่มมหาวิทยาลัยเรียบร้อยแล้ว", { redirectTo: "/backend/admin/universities" });
  });
}

export async function toggleUniversityAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("toggleUniversityAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบมหาวิทยาลัย");
    const active = await toggleUniversityActive(admin, id.data);
    revalidatePath("/backend/admin/universities");
    return ok(active ? "เปิดใช้งานมหาวิทยาลัยแล้ว" : "ปิดใช้งานมหาวิทยาลัยแล้ว (บัญชีที่เกี่ยวข้องจะถูกออกจากระบบ)");
  });
}

// ─────────────── Users ───────────────

export async function createUserAction(_prev: unknown, formData: FormData): Promise<ActionResult<Credentials>> {
  const admin = await requireAdmin();
  return run("createUserAction", async () => {
    const parsed = createUserSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    const creds = await createUser(admin, parsed.data);
    revalidatePath("/backend/admin/users");
    return ok("สร้างบัญชีผู้ใช้เรียบร้อยแล้ว", creds);
  });
}

export async function resetPasswordAction(_prev: unknown, formData: FormData): Promise<ActionResult<Credentials>> {
  const admin = await requireAdmin();
  return run("resetPasswordAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบบัญชีผู้ใช้");
    const creds = await resetUserPassword(admin, id.data);
    revalidatePath("/backend/admin/users");
    return ok("รีเซ็ตรหัสผ่านเรียบร้อยแล้ว", creds);
  });
}

export async function toggleUserStatusAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("toggleUserStatusAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบบัญชีผู้ใช้");
    const status = await toggleUserStatus(admin, id.data);
    revalidatePath("/backend/admin/users");
    return ok(status === "ACTIVE" ? "เปิดใช้งานบัญชีแล้ว" : "ระงับการใช้งานบัญชีแล้ว");
  });
}

// ─────────────── Sports & events ───────────────

export async function saveSportAction(id: string | null, _prev: unknown, formData: FormData): Promise<ActionResult<Redirect>> {
  const admin = await requireAdmin();
  return run("saveSportAction", async () => {
    if (id && !parseId(id).success) return fail("ไม่พบชนิดกีฬา");
    const parsed = sportSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    const sport = await saveSport(admin, id, parsed.data);
    revalidatePath("/backend/admin/sports");
    return ok(id ? "บันทึกข้อมูลชนิดกีฬาเรียบร้อยแล้ว" : "เพิ่มชนิดกีฬาเรียบร้อยแล้ว", { redirectTo: `/backend/admin/sports/${sport.id}` });
  });
}

export async function toggleSportAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("toggleSportAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบชนิดกีฬา");
    const open = await toggleSportOpen(admin, id.data);
    revalidatePath("/backend/admin/sports");
    revalidatePath(`/backend/admin/sports/${id.data}`);
    return ok(open ? "เปิดรับสมัครชนิดกีฬาแล้ว" : "ปิดรับสมัครชนิดกีฬาแล้ว");
  });
}

export async function deleteSportAction(_prev: unknown, formData: FormData): Promise<ActionResult<Redirect>> {
  const admin = await requireAdmin();
  return run("deleteSportAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบชนิดกีฬา");
    await deleteSport(admin, id.data);
    revalidatePath("/backend/admin/sports");
    return ok("ลบชนิดกีฬาเรียบร้อยแล้ว", { redirectTo: "/backend/admin/sports" });
  });
}

export async function saveEventAction(id: string | null, _prev: unknown, formData: FormData): Promise<ActionResult<Redirect>> {
  const admin = await requireAdmin();
  return run("saveEventAction", async () => {
    if (id && !parseId(id).success) return fail("ไม่พบรายการแข่งขัน");
    const parsed = sportEventSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    const ev = await saveEvent(admin, id, parsed.data);
    revalidatePath("/backend/admin/events");
    revalidatePath("/backend/admin/sports");
    revalidatePath(`/backend/admin/sports/${ev.sportId}`);
    return ok(id ? "บันทึกรายการแข่งขันเรียบร้อยแล้ว" : "เพิ่มรายการแข่งขันเรียบร้อยแล้ว", { redirectTo: `/backend/admin/sports/${ev.sportId}` });
  });
}

export async function toggleEventAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("toggleEventAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบรายการแข่งขัน");
    const { isOpen, sportId } = await toggleEventOpen(admin, id.data);
    revalidatePath("/backend/admin/events");
    revalidatePath("/backend/admin/sports");
    revalidatePath(`/backend/admin/sports/${sportId}`);
    return ok(isOpen ? "เปิดรับสมัครรายการแล้ว" : "ปิดรับสมัครรายการแล้ว");
  });
}

export async function deleteEventAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("deleteEventAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบรายการแข่งขัน");
    const sportId = await deleteEvent(admin, id.data);
    revalidatePath("/backend/admin/events");
    revalidatePath("/backend/admin/sports");
    revalidatePath(`/backend/admin/sports/${sportId}`);
    return ok("ลบรายการแข่งขันเรียบร้อยแล้ว");
  });
}

// ─────────────── Review ───────────────

export async function reviewAction(target: ReviewTarget, _prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("reviewAction", async () => {
    if (!["entry", "athlete", "official"].includes(target)) return fail("ประเภทข้อมูลไม่ถูกต้อง");
    const parsed = reviewSchema.safeParse(formDataToObject(formData, ["ids"]));
    if (!parsed.success) return fromZodError(parsed.error, parsed.error.issues[0]?.message);
    const count = await reviewRecords(admin, target, parsed.data);
    revalidatePath("/backend/admin", "layout");
    return ok(`บันทึกผลการตรวจสอบเรียบร้อยแล้ว ${count} รายการ`);
  });
}

// ─────────────── Documents & settings ───────────────

export async function deleteDocumentAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("deleteDocumentAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบเอกสาร");
    await deleteDocumentAdmin(admin, id.data);
    revalidatePath("/backend/admin/documents");
    return ok("ลบเอกสารเรียบร้อยแล้ว");
  });
}

export async function saveSettingsAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("saveSettingsAction", async () => {
    const parsed = settingsSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    await saveSettings(admin, parsed.data);
    revalidatePath("/", "layout");
    return ok("บันทึกการตั้งค่าระบบเรียบร้อยแล้ว");
  });
}

// ─────────────── Venues ───────────────

export async function saveVenueAction(id: string | null, _prev: unknown, formData: FormData): Promise<ActionResult<Redirect>> {
  const admin = await requireAdmin();
  return run("saveVenueAction", async () => {
    if (id && !parseId(id).success) return fail("ไม่พบสนามแข่งขัน");
    const parsed = venueSchema.safeParse(formDataToObject(formData, ["sportIds"]));
    if (!parsed.success) return fromZodError(parsed.error);
    const file = formData.get("image");
    const image = file instanceof File && file.size > 0 ? file : null;
    await saveVenue(admin, id, parsed.data, image);
    revalidatePath("/backend/admin/venues");
    return ok(id ? "บันทึกข้อมูลสนามเรียบร้อยแล้ว" : "เพิ่มสนามแข่งขันเรียบร้อยแล้ว", { redirectTo: "/backend/admin/venues" });
  });
}

export async function deleteVenueAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("deleteVenueAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบสนามแข่งขัน");
    await deleteVenue(admin, id.data);
    revalidatePath("/backend/admin/venues");
    return ok("ลบสนามแข่งขันเรียบร้อยแล้ว");
  });
}

// ─────────────── University coordinators ───────────────

export async function addCoordinatorAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("addCoordinatorAction", async () => {
    const parsed = coordinatorSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    await addCoordinator(admin, parsed.data);
    revalidatePath("/backend/admin/coordinators");
    return ok(`เพิ่มผู้ประสานงาน ${parsed.data.email} แล้ว`);
  });
}

export async function deleteCoordinatorAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("deleteCoordinatorAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบผู้ประสานงาน");
    await removeCoordinator(admin, id.data);
    revalidatePath("/backend/admin/coordinators");
    return ok("ลบผู้ประสานงานแล้ว");
  });
}

// ─────────────── Live streams ───────────────

export async function saveStreamAction(kind: "match" | "stage", id: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("saveStreamAction", async () => {
    if ((kind !== "match" && kind !== "stage") || !parseId(id).success) return fail("ไม่พบรายการแข่งขัน");
    const clear = formData.get("clear") === "1";
    const url = clear ? "" : String(formData.get("streamUrl") ?? "").trim();
    if (url.length > 500) return fail("ลิงก์ยาวเกินไป", { streamUrl: ["ลิงก์ยาวเกินไป"] });
    if (url && !isStreamUrl(url)) return fail("กรุณาใส่ลิงก์ที่ขึ้นต้นด้วย https://", { streamUrl: ["กรุณาใส่ลิงก์ที่ขึ้นต้นด้วย https://"] });
    await setStreamUrl(admin, kind, id, url || null);
    revalidatePath("/backend/admin/streams");
    revalidatePath("/backend/live");
    return ok(url ? "บันทึกลิงก์ถ่ายทอดสดแล้ว" : "ลบลิงก์ถ่ายทอดสดแล้ว");
  });
}

// ─────────────── Medals ───────────────

export async function saveEventMedalsAction(eventId: string, _prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("saveEventMedalsAction", async () => {
    if (!parseId(eventId).success) return fail("ไม่พบรายการแข่งขัน");
    const parsed = eventMedalsSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error, parsed.error.issues[0].message);
    await saveEventMedals(admin, eventId, parsed.data);
    revalidatePath("/backend/admin/medals");
    revalidatePath("/backend/live/medals");
    return ok("บันทึกเหรียญรางวัลแล้ว");
  });
}

// ─────────────── Home page: news + mock-data switch ───────────────

export async function saveNewsAction(id: string | null, _prev: unknown, formData: FormData): Promise<ActionResult<Redirect>> {
  const admin = await requireAdmin();
  return run("saveNewsAction", async () => {
    if (id && !parseId(id).success) return fail("ไม่พบข่าว");
    const parsed = newsSchema.safeParse(formDataToObject(formData));
    if (!parsed.success) return fromZodError(parsed.error);
    const file = formData.get("image");
    const image = file instanceof File && file.size > 0 ? file : null;
    await saveNews(admin, id, parsed.data, image);
    revalidatePath("/backend/admin/news");
    revalidatePath("/");
    return ok(id ? "บันทึกข่าวเรียบร้อยแล้ว" : "เพิ่มข่าวเรียบร้อยแล้ว", { redirectTo: "/backend/admin/news" });
  });
}

export async function deleteNewsAction(_prev: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("deleteNewsAction", async () => {
    const id = parseId(formData.get("id"));
    if (!id.success) return fail("ไม่พบข่าว");
    await deleteNews(admin, id.data);
    revalidatePath("/backend/admin/news");
    revalidatePath("/");
    return ok("ลบข่าวเรียบร้อยแล้ว");
  });
}

/** Dashboard switch: show or hide mock/sample data on the public home page. */
export async function toggleHomeMockAction(): Promise<ActionResult> {
  const admin = await requireAdmin();
  return run("toggleHomeMockAction", async () => {
    const next = !(await getHomeShowMock());
    await setHomeShowMock(admin.id, next);
    await writeAudit({ userId: admin.id, action: "HOME_MOCK_TOGGLED", entityType: "SystemSetting", details: { showMock: next } });
    revalidatePath("/");
    revalidatePath("/backend/admin");
    return ok(next ? "แสดงข้อมูลตัวอย่างบนหน้าแรกแล้ว" : "ซ่อนข้อมูลตัวอย่างบนหน้าแรกแล้ว");
  });
}
