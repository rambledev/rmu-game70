import "server-only";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { writeAudit } from "@/lib/audit";
import { UserFacingError } from "@/lib/action-result";
import { deleteUpload, saveUpload } from "@/lib/storage";
import type { SessionUser } from "@/lib/auth";
import type { venueSchema } from "@/lib/validations/admin";

const log = createLogger("VenueService");
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const SELECT = {
  id: true, name: true, description: true, latitude: true, longitude: true, mapUrl: true, imageKey: true, updatedAt: true,
  sports: { select: { id: true, nameTh: true }, orderBy: { sortOrder: "asc" } },
} as const;

export async function listVenues() {
  log.start("listVenues");
  const rows = await prisma.venue.findMany({ select: SELECT, orderBy: { name: "asc" } });
  log.end("listVenues", { count: rows.length });
  return rows;
}

export async function getVenue(id: string) {
  log.start("getVenue", { id });
  const row = await prisma.venue.findUnique({ where: { id }, select: SELECT });
  log.end("getVenue", { found: Boolean(row) });
  return row;
}

/** Venue photos are public (shown on public pages later). */
export async function getVenueImage(id: string) {
  log.start("getVenueImage", { id });
  const row = await prisma.venue.findUnique({ where: { id }, select: { imageKey: true, imageMime: true } });
  log.end("getVenueImage", { found: Boolean(row?.imageKey) });
  return row?.imageKey ? { storageKey: row.imageKey, mimeType: row.imageMime ?? "image/jpeg" } : null;
}

export async function saveVenue(admin: SessionUser, id: string | null, input: z.infer<typeof venueSchema>, image: File | null) {
  log.start("saveVenue", { id, name: input.name, sports: input.sportIds.length, hasImage: Boolean(image) });
  const clash = await prisma.venue.findFirst({ where: { name: input.name, ...(id ? { id: { not: id } } : {}) } });
  if (clash) throw new UserFacingError("มีสนามชื่อนี้อยู่แล้ว");
  const old = id ? await prisma.venue.findUnique({ where: { id }, select: { imageKey: true } }) : null;
  if (id && !old) throw new UserFacingError("ไม่พบสนามแข่งขัน");

  // Validate + store the new photo before touching the row, so a bad file changes nothing.
  const stored = image ? await saveUpload(image, "image", IMAGE_MAX_BYTES) : null;
  const imageData = stored ? { imageKey: stored.storageKey, imageMime: stored.mimeType } : input.removeImage ? { imageKey: null, imageMime: null } : {};
  const data = { name: input.name, description: input.description, mapUrl: input.mapUrl, latitude: input.latitude, longitude: input.longitude, ...imageData };
  const sports = input.sportIds.map((sid) => ({ id: sid }));
  try {
    const row = id
      ? await prisma.venue.update({ where: { id }, data: { ...data, sports: { set: sports } } })
      : await prisma.venue.create({ data: { ...data, sports: { connect: sports } } });
    if (old?.imageKey && "imageKey" in imageData) await deleteUpload(old.imageKey);
    await writeAudit({ userId: admin.id, action: id ? "VENUE_UPDATED" : "VENUE_CREATED", entityType: "Venue", entityId: row.id, details: { name: row.name, imageChanged: "imageKey" in imageData } });
    log.end("saveVenue", { id: row.id });
    return row;
  } catch (error) {
    if (stored) await deleteUpload(stored.storageKey);
    throw error;
  }
}

export async function deleteVenue(admin: SessionUser, id: string) {
  log.start("deleteVenue", { id });
  const row = await prisma.venue.findUnique({ where: { id }, select: { name: true, imageKey: true, latitude: true, longitude: true } });
  if (!row) throw new UserFacingError("ไม่พบสนามแข่งขัน");
  await prisma.venue.delete({ where: { id } });
  if (row.imageKey) await deleteUpload(row.imageKey);
  // Keep what was deleted in the audit trail.
  await writeAudit({ userId: admin.id, action: "VENUE_DELETED", entityType: "Venue", entityId: id, details: { name: row.name, latitude: row.latitude, longitude: row.longitude } });
  log.end("deleteVenue", { id });
}

export async function listSportOptions() {
  log.start("listSportOptions");
  const rows = await prisma.sport.findMany({ where: { deletedAt: null }, select: { id: true, nameTh: true }, orderBy: { sortOrder: "asc" } });
  log.end("listSportOptions", { count: rows.length });
  return rows;
}
