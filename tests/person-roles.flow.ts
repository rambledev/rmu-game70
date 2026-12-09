/**
 * Integration self-check of athlete / team-manager accounts against the dev DB (self-cleaning).
 * Run: node --conditions=react-server --import tsx tests/person-roles.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import type { PersonContext, SessionUser } from "@/lib/auth";
import { accountForPersonId, accountForVerifiedEmail } from "@/services/person-login.service";
import { getMyFixtures, getMyProfile } from "@/services/person-portal.service";
import { addAthleteToEntry, getTeamBoard, removeAthleteFromEntry, submitManagedEntry } from "@/services/team-manager.service";
import { setPersonEmail } from "@/services/person.service";
import { getDocumentForUser } from "@/services/document.service";

const tag = Date.now().toString(36);
const mkPerson = (universityId: string, firstName: string, email: string | null) =>
  prisma.person.create({ data: { universityId, nationalIdHash: `test-${tag}-${firstName}`, nationalIdEnc: "x", nationalIdLast4: "0000", prefix: "นาย", firstName, lastName: `ทดสอบ${tag}`, gender: "MALE", birthDate: new Date("2003-05-01"), email } });

async function main() {
  const uni = await prisma.university.findFirstOrThrow({ where: { shortName: "มรม." } });
  const repUser = await prisma.user.findFirstOrThrow({ where: { role: "UNIVERSITY_ADMIN", universityId: uni.id } });
  const rep = { user: { id: repUser.id, role: "UNIVERSITY_ADMIN" } as SessionUser, universityId: uni.id };
  const snooker = await prisma.sport.findFirstOrThrow({ where: { code: "SP015" } });
  const other = await prisma.sport.findFirstOrThrow({ where: { code: "SP009" } });
  const mkEvent = (sportId: string, status: "DRAFT" | "APPROVED") =>
    prisma.sportEvent.create({ data: { sportId, code: `PR${tag}${status[0]}`, nameTh: `ทดสอบบทบาท ${status}`, gender: "MALE", format: "TEAM", scoringType: "SETS", minAthletes: 1, maxAthletes: 3, isOpen: true, sortOrder: 9999, entries: { create: { universityId: uni.id, status } } }, include: { entries: true } });
  const evTeam = await mkEvent(snooker.id, "DRAFT");
  const evOther = await mkEvent(other.id, "APPROVED");
  const managerEmail = `mgr-${tag}@gmail.com`;
  const athleteEmail = `ath-${tag}@gmail.com`;
  const manager = await mkPerson(uni.id, "ผู้จัดการ", managerEmail);
  const athlete = await mkPerson(uni.id, "นักกีฬา", null);
  const official = await prisma.teamOfficial.create({ data: { universityId: uni.id, personId: manager.id, sportId: snooker.id, position: "TEAM_MANAGER", status: "SUBMITTED" } });
  const reg = await prisma.athleteRegistration.create({ data: { universityId: uni.id, personId: athlete.id, entryId: evOther.entries[0].id, status: "APPROVED" } });
  const doc = await prisma.registrationDocument.findFirst({ where: { universityId: uni.id, deletedAt: null, personId: { not: athlete.id } } });
  try {
    // ── sign-in: e-mail → person → role
    await assert.rejects(accountForVerifiedEmail(athleteEmail), /ไม่พบอีเมล/, "no e-mail set yet");
    await setPersonEmail(rep, athlete.id, athleteEmail);
    await assert.rejects(setPersonEmail(rep, manager.id, athleteEmail), /ถูกใช้กับบุคคลอื่น/, "one e-mail, one person");
    const a = await accountForVerifiedEmail(` ${athleteEmail.toUpperCase()} `);
    assert.equal(a.role, "ATHLETE");
    const m = await accountForVerifiedEmail(managerEmail);
    assert.equal(m.role, "TEAM_MANAGER");
    assert.equal((await accountForVerifiedEmail(managerEmail)).userId, m.userId, "same account on the next sign-in");
    assert.equal((await accountForPersonId(manager.id)).userId, m.userId, "quick login reuses the same account");

    const athleteUser = { id: a.userId, role: "ATHLETE", personId: athlete.id, universityId: uni.id } as SessionUser;
    const managerUser = { id: m.userId, role: "TEAM_MANAGER", personId: manager.id, universityId: uni.id } as SessionUser;
    const actx: PersonContext = { user: athleteUser, personId: athlete.id, universityId: uni.id };
    const mctx: PersonContext = { user: managerUser, personId: manager.id, universityId: uni.id };

    // ── athlete: own data only
    assert.equal((await getMyProfile(actx))!.registrations.length, 1);
    assert.deepEqual((await getMyFixtures(actx)).entryIds, [evOther.entries[0].id]);
    if (doc) {
      assert.equal(await getDocumentForUser(athleteUser, doc.id), null, "athlete cannot open other people's files");
      assert.ok(await getDocumentForUser({ id: repUser.id, role: "UNIVERSITY_ADMIN", universityId: uni.id } as SessionUser, doc.id), "university still can");
    }

    // ── team manager: roster of the managed sport only
    const board = await getTeamBoard(mctx);
    const entry = board.sports.flatMap((s) => s.events).find((e) => e.id === evTeam.id)!.entries[0];
    assert.ok(entry, "managed sport's entry listed");
    assert.ok(board.candidates.some((c) => c.id === athlete.id), "registered athlete can be picked");
    assert.ok(!board.sports.some((s) => s.id === other.id), "other sports not listed");
    await assert.rejects(submitManagedEntry(mctx, entry.id), /อย่างน้อย 1 คน/);
    await addAthleteToEntry(mctx, entry.id, athlete.id);
    await assert.rejects(addAthleteToEntry(mctx, entry.id, athlete.id), /อยู่ในรายการนี้แล้ว/);
    await assert.rejects(addAthleteToEntry(mctx, evOther.entries[0].id, athlete.id), /ไม่ได้เป็นผู้จัดการทีม/, "not their sport");
    await assert.rejects(addAthleteToEntry(mctx, entry.id, manager.id), /ไม่พบนักกีฬา/, "only registered athletes");
    const added = await prisma.athleteRegistration.findFirstOrThrow({ where: { personId: athlete.id, entryId: entry.id, deletedAt: null } });
    await removeAthleteFromEntry(mctx, added.id);
    await addAthleteToEntry(mctx, entry.id, athlete.id);
    await submitManagedEntry(mctx, entry.id);
    assert.equal((await prisma.universitySportEntry.findUniqueOrThrow({ where: { id: entry.id } })).status, "SUBMITTED");
    await assert.rejects(removeAthleteFromEntry(mctx, reg.id), /ไม่ได้เป็นผู้จัดการทีม|ไม่สามารถนำออก/, "approved / other sport stays");

    // ── changing the e-mail ends their sessions and blocks the old address
    await setPersonEmail(rep, athlete.id, null);
    await assert.rejects(accountForVerifiedEmail(athleteEmail), /ไม่พบอีเมล/);
    console.log("person roles flow OK");
  } finally {
    const userIds = (await prisma.user.findMany({ where: { personId: { in: [manager.id, athlete.id] } }, select: { id: true } })).map((u) => u.id);
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { OR: [{ userId: { in: userIds } }, { entityId: { in: [manager.id, athlete.id, ...evTeam.entries.map((e) => e.id)] } }] } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.athleteRegistration.deleteMany({ where: { personId: { in: [manager.id, athlete.id] } } });
    await prisma.teamOfficial.deleteMany({ where: { id: official.id } });
    await prisma.person.deleteMany({ where: { id: { in: [manager.id, athlete.id] } } });
    await prisma.universitySportEntry.deleteMany({ where: { sportEventId: { in: [evTeam.id, evOther.id] } } });
    await prisma.sportEvent.deleteMany({ where: { id: { in: [evTeam.id, evOther.id] } } });
    await prisma.$disconnect();
  }
}
main();
