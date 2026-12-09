import "server-only";
import { TEAM_OFFICIAL, TEAM_REG } from "@/lib/registration-filters";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";

const log = createLogger("DashboardService");

/** University dashboard figures (5.2) — every count is scoped by universityId. */
export async function getUniversityDashboard(universityId: string) {
  log.start("getUniversityDashboard", { universityId });
  const [openSports, entries, athletes, controllers, coaches, managers, pendingEntries, pendingRegs, approvedEntries, approvedRegs, applications, recentReviews] =
    await Promise.all([
      prisma.sport.count({ where: { deletedAt: null, isOpen: true } }),
      prisma.universitySportEntry.count({ where: { universityId, deletedAt: null } }),
      prisma.person.count({ where: { universityId, deletedAt: null, registrations: { some: TEAM_REG } } }),
      prisma.teamOfficial.count({ where: { universityId, ...TEAM_OFFICIAL, position: "TEAM_CONTROLLER" } }),
      prisma.teamOfficial.count({ where: { universityId, ...TEAM_OFFICIAL, position: "COACH" } }),
      prisma.teamOfficial.count({ where: { universityId, ...TEAM_OFFICIAL, position: "TEAM_MANAGER" } }),
      prisma.universitySportEntry.count({ where: { universityId, deletedAt: null, status: { in: ["SUBMITTED", "PENDING"] } } }),
      prisma.athleteRegistration.count({ where: { universityId, deletedAt: null, status: { in: ["SUBMITTED", "PENDING"] } } }),
      prisma.universitySportEntry.count({ where: { universityId, deletedAt: null, status: "APPROVED" } }),
      prisma.athleteRegistration.count({ where: { universityId, deletedAt: null, status: "APPROVED" } }),
      // Applicants (athletes or officials) waiting for the coordinator's selection.
      prisma.person.count({
        where: {
          universityId,
          deletedAt: null,
          OR: [{ registrations: { some: { deletedAt: null, status: "APPLIED" } } }, { officialRoles: { some: { deletedAt: null, status: "APPLIED" } } }],
        },
      }),
      prisma.universitySportEntry.findMany({
        where: { universityId, deletedAt: null, status: { in: ["REJECTED", "REVISION_REQUIRED"] } },
        include: { sportEvent: { include: { sport: true } } },
        orderBy: { reviewedAt: "desc" },
        take: 5,
      }),
    ]);
  const result = {
    openSports, entries, athletes, controllers, coaches, managers,
    pending: pendingEntries + pendingRegs,
    approved: approvedEntries + approvedRegs,
    applications,
    recentReviews,
  };
  log.end("getUniversityDashboard", { ...result, recentReviews: recentReviews.length });
  return result;
}

export async function getAdminDashboard() {
  log.start("getAdminDashboard");
  const [universities, activeUsers, sports, events, entries, persons, regs, officials, entryByStatus, regByStatus, perUniversity] = await Promise.all([
    prisma.university.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    prisma.sport.count({ where: { deletedAt: null } }),
    prisma.sportEvent.count({ where: { deletedAt: null } }),
    prisma.universitySportEntry.count({ where: { deletedAt: null } }),
    prisma.person.count({ where: { deletedAt: null, registrations: { some: TEAM_REG } } }),
    prisma.athleteRegistration.count({ where: TEAM_REG }),
    prisma.teamOfficial.count({ where: TEAM_OFFICIAL }),
    prisma.universitySportEntry.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } }),
    prisma.athleteRegistration.groupBy({ by: ["status"], where: TEAM_REG, _count: { _all: true } }),
    prisma.university.findMany({
      where: { deletedAt: null },
      orderBy: { code: "asc" },
      select: {
        id: true, code: true, nameTh: true, shortName: true,
        _count: {
          select: {
            entries: { where: { deletedAt: null } },
            registrations: { where: TEAM_REG },
            officials: { where: TEAM_OFFICIAL },
          },
        },
        users: { where: { deletedAt: null }, select: { lastLoginAt: true, mustChangePassword: true } },
      },
    }),
  ]);
  const toMap = (rows: { status: string; _count: { _all: number } }[]) => Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Record<string, number>;
  const result = {
    universities, activeUsers, sports, events, entries, persons, regs, officials,
    entryByStatus: toMap(entryByStatus),
    regByStatus: toMap(regByStatus),
    perUniversity,
  };
  log.end("getAdminDashboard", { universities, entries, regs });
  return result;
}
