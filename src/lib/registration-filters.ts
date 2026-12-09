import type { Prisma } from "@/generated/prisma/client";

/** Registrations that belong to a team (excludes self-registered applications not yet selected). */
export const TEAM_REG = { deletedAt: null, status: { not: "APPLIED" } } satisfies Prisma.AthleteRegistrationWhereInput;

/** Team officials that belong to a team (excludes link applications not yet selected). */
export const TEAM_OFFICIAL = { deletedAt: null, status: { not: "APPLIED" } } satisfies Prisma.TeamOfficialWhereInput;
