import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createLogger } from "@/lib/logger";
import { uuidSchema } from "@/lib/validations/common";
import { readUpload } from "@/lib/storage";
import { getMediaForViewer } from "@/services/match-result.service";

const log = createLogger("ResultMediaRoute");

/** Match Result photos/posters: public once the result is PUBLISHED, otherwise result staff only. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  log.start("GET", { id });
  if (!uuidSchema.safeParse(id).success) return new NextResponse("ไม่พบไฟล์", { status: 404 });
  const user = await getSessionUser();
  const media = await getMediaForViewer(user, id);
  if (!media) {
    log.warn("GET", "media not found or not permitted", { id, userId: user?.id ?? null });
    return new NextResponse("ไม่พบไฟล์", { status: 404 });
  }
  try {
    const data = await readUpload(media.storageKey);
    const ext = media.mimeType.split("/")[1] ?? "jpg";
    const download = req.nextUrl.searchParams.get("download") === "1";
    log.end("GET", { id, size: data.length });
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": media.mimeType,
        "Content-Length": String(data.length),
        "Cache-Control": media.public ? "public, max-age=300" : "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="match-result-${media.variant}.${ext}"`,
      },
    });
  } catch (error) {
    log.error("GET", "file read failed", { error, id });
    return new NextResponse("ไม่พบไฟล์", { status: 404 });
  }
}
