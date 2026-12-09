import "server-only";
import { headers } from "next/headers";

export interface RequestMeta {
  ipAddress: string;
  userAgent: string;
}

/** Client IP and user agent from the incoming request (trusts the first proxy hop). */
export async function getRequestMeta(): Promise<RequestMeta> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ipAddress = (forwarded || h.get("x-real-ip") || "unknown").slice(0, 64);
  const userAgent = (h.get("user-agent") || "unknown").slice(0, 512);
  return { ipAddress, userAgent };
}
