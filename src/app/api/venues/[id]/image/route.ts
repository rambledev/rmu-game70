import { NextResponse } from "next/server";
import { createLogger } from "@/lib/logger";
import { uuidSchema } from "@/lib/validations/common";
import { readUpload } from "@/lib/storage";
import { getVenueImage } from "@/services/admin/venue.service";

const log = createLogger("VenueImageRoute");

/** Venue photo (public: venues are public information). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  log.start("GET", { id });
  if (!uuidSchema.safeParse(id).success) return new NextResponse("ไม่พบไฟล์", { status: 404 });
  const img = await getVenueImage(id);
  if (!img) return new NextResponse("ไม่พบไฟล์", { status: 404 });
  try {
    const data = await readUpload(img.storageKey);
    log.end("GET", { id, size: data.length });
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": img.mimeType,
        "Content-Length": String(data.length),
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    log.error("GET", "file read failed", { error, id });
    return new NextResponse("ไม่พบไฟล์", { status: 404 });
  }
}
