import { NextResponse } from "next/server";
import { getLiveVersion } from "@/services/live.service";

export const dynamic = "force-dynamic";

/** Public change marker polled by the live results page. */
export async function GET() {
  try {
    const version = await getLiveVersion();
    return NextResponse.json({ version }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[LiveVersionRoute][GET] ERROR", { error: error instanceof Error ? error.message : error });
    return NextResponse.json({ version: null }, { status: 503 });
  }
}
