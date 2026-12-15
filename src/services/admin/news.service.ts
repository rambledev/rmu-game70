import "server-only";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { deleteUpload, saveUpload } from "@/lib/storage";
import type { SessionUser } from "@/lib/auth";
import type { newsSchema } from "@/lib/validations/admin";

const log = createLogger("NewsService");
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const SELECT = {
  id: true, category: true, titleTh: true, titleEn: true, leadTh: true, leadEn: true, bodyTh: true, bodyEn: true,
  imageKey: true, publishedAt: true, isMock: true, updatedAt: true,
} as const;

export async function listNews() {
  log.start("listNews");
  const rows = await prisma.news.findMany({ select: SELECT, orderBy: { publishedAt: "desc" } });
  log.end("listNews", { count: rows.length });
  return rows;
}

export async function getNews(id: string) {
  log.start("getNews", { id });
  const row = await prisma.news.findUnique({ where: { id }, select: SELECT });
  log.end("getNews", { found: Boolean(row) });
  return row;
}

/** News pictures are public (shown on the home page). */
export async function getNewsImage(id: string) {
  log.start("getNewsImage", { id });
  const row = await prisma.news.findUnique({ where: { id }, select: { imageKey: true, imageMime: true } });
  log.end("getNewsImage", { found: Boolean(row?.imageKey) });
  return row?.imageKey ? { storageKey: row.imageKey, mimeType: row.imageMime ?? "image/jpeg" } : null;
}

export async function saveNews(admin: SessionUser, id: string | null, input: z.infer<typeof newsSchema>, image: File | null) {
  log.start("saveNews", { id, title: input.titleTh, hasImage: Boolean(image) });
  const old = id ? await prisma.news.findUnique({ where: { id }, select: { imageKey: true } }) : null;
  if (id && !old) throw new UserFacingError("ไม่พบข่าว");

  // Store the new picture before touching the row, so a bad file changes nothing.
  const stored = image ? await saveUpload(image, "image", IMAGE_MAX_BYTES) : null;
  const imageData = stored ? { imageKey: stored.storageKey, imageMime: stored.mimeType } : input.removeImage ? { imageKey: null, imageMime: null } : {};
  const fields = { category: input.category, titleTh: input.titleTh, titleEn: input.titleEn, leadTh: input.leadTh, leadEn: input.leadEn, bodyTh: input.bodyTh, bodyEn: input.bodyEn };
  // Date picked in Thai time; noon keeps it on the same day in every timezone.
  const data = { ...fields, publishedAt: new Date(`${input.publishedAt}T12:00:00+07:00`), ...imageData };
  try {
    // An admin edit makes a sample news item real.
    const row = id ? await prisma.news.update({ where: { id }, data: { ...data, isMock: false } }) : await prisma.news.create({ data });
    if (old?.imageKey && "imageKey" in imageData) await deleteUpload(old.imageKey);
    await writeAudit({ userId: admin.id, action: id ? "NEWS_UPDATED" : "NEWS_CREATED", entityType: "News", entityId: row.id, details: { title: row.titleTh, imageChanged: "imageKey" in imageData } });
    log.end("saveNews", { id: row.id });
    return row;
  } catch (error) {
    if (stored) await deleteUpload(stored.storageKey);
    throw error;
  }
}

export async function deleteNews(admin: SessionUser, id: string) {
  log.start("deleteNews", { id });
  const row = await prisma.news.findUnique({ where: { id }, select: { titleTh: true, imageKey: true } });
  if (!row) throw new UserFacingError("ไม่พบข่าว");
  await prisma.news.delete({ where: { id } });
  if (row.imageKey) await deleteUpload(row.imageKey);
  await writeAudit({ userId: admin.id, action: "NEWS_DELETED", entityType: "News", entityId: id, details: { title: row.titleTh } });
  log.end("deleteNews", { id });
}
