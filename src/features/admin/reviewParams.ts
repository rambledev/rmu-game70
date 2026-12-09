import { z } from "zod";
import { listQuerySchema } from "@/lib/validations/common";

type Raw = Record<string, string | string[] | undefined>;

/** Parses admin list filters from searchParams (invalid values are dropped). */
export function parseAdminQuery(raw: Raw) {
  const one = (k: string) => (typeof raw[k] === "string" && raw[k] !== "" ? (raw[k] as string) : undefined);
  const query = listQuerySchema.parse({
    q: one("q"),
    page: one("page"),
    status: one("status"),
    sport: z.uuid().optional().catch(undefined).parse(one("sport")),
    university: z.uuid().optional().catch(undefined).parse(one("university")),
  });
  const params = { q: query.q, status: query.status, sport: query.sport, university: query.university };
  return { query, params };
}
