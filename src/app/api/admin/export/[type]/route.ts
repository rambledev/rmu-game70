import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser, isAdminRole } from "@/lib/auth";
import { createLogger } from "@/lib/logger";
import { buildExport } from "@/services/admin/report.service";

const log = createLogger("ExportRoute");
const typeSchema = z.enum(["accounts", "athletes", "officials", "entries", "sports"]);

/** CSV export — System Administrator only (checked server-side, never trusts the client). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  log.start("GET", { type });
  const user = await getSessionUser();
  if (!user || user.mustChangePassword) return new NextResponse("ไม่ได้รับอนุญาต", { status: 401 });
  if (!isAdminRole(user.role)) {
    log.warn("GET", "non-admin export attempt", { userId: user.id });
    return new NextResponse("ไม่มีสิทธิ์เข้าถึง", { status: 403 });
  }
  const parsed = typeSchema.safeParse(type);
  if (!parsed.success) return new NextResponse("ไม่พบรายงาน", { status: 404 });
  try {
    const { filename, body } = await buildExport(user, parsed.data);
    log.end("GET", { type, filename });
    return new NextResponse(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    log.error("GET", "export failed", { error, type });
    return new NextResponse("ระบบไม่สามารถสร้างรายงานได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง", { status: 500 });
  }
}
