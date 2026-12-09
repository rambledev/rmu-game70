import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createLogger } from "@/lib/logger";
import { uuidSchema } from "@/lib/validations/common";
import { readUpload } from "@/lib/storage";
import { getDocumentForUser } from "@/services/document.service";

const log = createLogger("FilesRoute");

/** Serves private uploads only to authorised users (admin or owning university). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  log.start("GET", { id });
  const user = await getSessionUser();
  if (!user) return new NextResponse("ไม่ได้รับอนุญาต", { status: 401 });
  if (!uuidSchema.safeParse(id).success) return new NextResponse("ไม่พบไฟล์", { status: 404 });

  const doc = await getDocumentForUser(user, id);
  // Same response for "not found" and "not yours" to avoid leaking existence (IDOR).
  if (!doc) {
    log.warn("GET", "document not found or not permitted", { id, userId: user.id });
    return new NextResponse("ไม่พบไฟล์", { status: 404 });
  }
  try {
    const data = await readUpload(doc.storageKey);
    log.end("GET", { id, size: data.length });
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Length": String(data.length),
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        "Content-Disposition": `${doc.mimeType === "application/pdf" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
      },
    });
  } catch (error) {
    log.error("GET", "file read failed", { error, id });
    return new NextResponse("ไม่พบไฟล์", { status: 404 });
  }
}
