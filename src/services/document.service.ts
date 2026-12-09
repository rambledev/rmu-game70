import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";
import { saveUpload, type StoredFile } from "@/lib/storage";
import { getSettings } from "@/lib/settings";
import type { Prisma } from "@/generated/prisma/client";
import type { DocumentType } from "@/generated/prisma/enums";
import type { SessionUser } from "@/lib/auth";

const log = createLogger("DocumentService");

/** Validates and stores the file on disk (call BEFORE the DB transaction). */
export async function storePhoto(file: File): Promise<StoredFile> {
  log.start("storePhoto", { size: file.size });
  const { maxUploadMb } = await getSettings();
  const stored = await saveUpload(file, "image", maxUploadMb * 1024 * 1024);
  log.end("storePhoto", { storageKey: stored.storageKey });
  return stored;
}

export async function storeDocument(file: File): Promise<StoredFile> {
  log.start("storeDocument", { size: file.size });
  const { maxUploadMb } = await getSettings();
  const stored = await saveUpload(file, "document", Math.max(maxUploadMb, 5) * 1024 * 1024);
  log.end("storeDocument", { storageKey: stored.storageKey });
  return stored;
}

/** Proof of being university personnel: PDF or image (max 5 MB). */
export async function storeProof(file: File): Promise<StoredFile> {
  log.start("storeProof", { size: file.size });
  const stored = await saveUpload(file, "document", 5 * 1024 * 1024);
  log.end("storeProof", { storageKey: stored.storageKey });
  return stored;
}

/** Creates the document row and (for photos) links it as the person's current photo. */
export async function attachDocument(
  tx: Prisma.TransactionClient,
  params: { universityId: string; personId: string; userId: string | null; type: DocumentType; stored: StoredFile },
): Promise<string> {
  log.start("attachDocument", { personId: params.personId, type: params.type });
  const doc = await tx.registrationDocument.create({
    data: {
      universityId: params.universityId,
      personId: params.personId,
      type: params.type,
      originalName: params.stored.originalName,
      storageKey: params.stored.storageKey,
      mimeType: params.stored.mimeType,
      sizeBytes: params.stored.sizeBytes,
      uploadedById: params.userId,
    },
  });
  if (params.type === "PHOTO") {
    await tx.person.update({ where: { id: params.personId }, data: { photoDocumentId: doc.id } });
  }
  log.end("attachDocument", { documentId: doc.id });
  return doc.id;
}

/**
 * Returns a document only if the user may read it: admins see all, university
 * accounts only their own university's files (IDOR protection).
 */
export async function getDocumentForUser(user: SessionUser, documentId: string) {
  log.start("getDocumentForUser", { userId: user.id, documentId });
  const doc = await prisma.registrationDocument.findFirst({
    where: {
      id: documentId,
      deletedAt: null,
      ...(user.role === "ADMIN" ? {} : { universityId: user.universityId ?? "00000000-0000-0000-0000-000000000000" }),
      // athletes / team managers see only their own files, never other people of their university
      ...(user.role === "ATHLETE" || user.role === "TEAM_MANAGER" ? { personId: user.personId ?? "00000000-0000-0000-0000-000000000000" } : {}),
    },
  });
  log.end("getDocumentForUser", { found: Boolean(doc) });
  return doc;
}
