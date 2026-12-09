import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { getEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { UserFacingError } from "@/lib/action-result";

const log = createLogger("Storage");

export type UploadKind = "image" | "document";

interface DetectedType {
  mime: string;
  ext: string;
}

/** Detects the real file type from magic bytes (never trusts the browser's MIME type). */
export function detectFileType(buf: Buffer): DetectedType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { mime: "image/png", ext: "png" };
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP")
    return { mime: "image/webp", ext: "webp" };
  if (buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  return null;
}

const ALLOWED: Record<UploadKind, string[]> = {
  image: ["image/jpeg", "image/png", "image/webp"],
  document: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
};

function uploadRoot(): string {
  return path.resolve(getEnv().UPLOAD_DIR);
}

function resolveKey(storageKey: string): string {
  const root = uploadRoot();
  const full = path.resolve(root, storageKey);
  if (!full.startsWith(root + path.sep)) throw new Error("[Storage] Path traversal attempt blocked");
  return full;
}

export interface StoredFile {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  originalName: string;
}

/** Validates (size + magic bytes) and writes an upload to private storage. */
export async function saveUpload(file: File, kind: UploadKind, maxBytes: number): Promise<StoredFile> {
  log.start("saveUpload", { name: file.name, size: file.size, declaredType: file.type, kind, maxBytes });
  if (file.size === 0) throw new UserFacingError("ไฟล์ที่เลือกไม่มีข้อมูล กรุณาเลือกไฟล์ใหม่");
  if (file.size > maxBytes) {
    throw new UserFacingError(`ไฟล์มีขนาดใหญ่เกินกำหนด (ไม่เกิน ${Math.round(maxBytes / 1024 / 1024)} MB)`);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectFileType(buf);
  if (!detected || !ALLOWED[kind].includes(detected.mime)) {
    log.warn("saveUpload", "rejected file type", { detected, declaredType: file.type });
    throw new UserFacingError(
      kind === "image" ? "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP" : "รองรับเฉพาะไฟล์ PDF, JPG, PNG หรือ WEBP",
    );
  }
  const now = new Date();
  const storageKey = path.posix.join(
    String(now.getUTCFullYear()),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    `${randomUUID()}.${detected.ext}`,
  );
  const full = resolveKey(storageKey);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, buf, { mode: 0o640 });
  const result: StoredFile = {
    storageKey,
    mimeType: detected.mime,
    sizeBytes: buf.length,
    originalName: file.name.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 200) || `upload.${detected.ext}`,
  };
  log.end("saveUpload", { storageKey, mimeType: result.mimeType, sizeBytes: result.sizeBytes });
  return result;
}

export async function readUpload(storageKey: string): Promise<Buffer> {
  log.start("readUpload", { storageKey });
  const data = await readFile(resolveKey(storageKey));
  log.end("readUpload", { size: data.length });
  return data;
}

export async function deleteUpload(storageKey: string): Promise<void> {
  log.start("deleteUpload", { storageKey });
  await unlink(resolveKey(storageKey)).catch((error) => log.warn("deleteUpload", "file not removed", { error }));
  log.end("deleteUpload");
}
