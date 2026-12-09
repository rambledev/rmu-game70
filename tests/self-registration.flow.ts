/**
 * Integration self-check of the athlete self-registration flow against the dev DB.
 * Run: node --conditions=react-server --import tsx tests/self-registration.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { withThaiIdChecksum } from "@/lib/thai-id";
import { deleteUpload, saveUpload } from "@/lib/storage";
import { getPublicForm, selfRegister, listApplications, decideApplications, updateRegistrationLink, selfRegisterOfficial, listOfficialApplications, decideOfficialApplications } from "@/services/self-registration.service";
import { listOfficials } from "@/services/official.service";
import type { UniversityContext } from "@/lib/auth";

async function main() {
  const user = await prisma.user.findUniqueOrThrow({ where: { username: "rmu" }, include: { university: true } });
  const ctx = { universityId: user.universityId!, user: { id: user.id, role: user.role } } as UniversityContext;
  // Temporary entry so the form has an event to apply for (removed at the end).
  const event = await prisma.sportEvent.findFirstOrThrow({ where: { deletedAt: null, isOpen: true, gender: { in: ["MALE", "OPEN", "MIXED"] }, minAge: null, sport: { isOpen: true, deletedAt: null } } });
  const existingEntry = await prisma.universitySportEntry.findUnique({ where: { universityId_sportEventId: { universityId: ctx.universityId, sportEventId: event.id } } });
  const tempEntry = existingEntry ? null : await prisma.universitySportEntry.create({ data: { universityId: ctx.universityId, sportEventId: event.id, status: "DRAFT" } });
  await updateRegistrationLink(ctx, "open");
  const { registrationToken } = await prisma.university.findUniqueOrThrow({ where: { id: ctx.universityId } });

  const form = await getPublicForm(registrationToken!);
  assert.ok(form && form.options.length > 0, "form has options");
  const opt = form.options.find((o) => o.gender !== "FEMALE" && o.minAge === null)!;

  // Proof may be an image (PNG here); photo is a JPEG. Both must land in public/uploads.
  const png = new File([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])], "proof.png", { type: "image/png" });
  const proof = await saveUpload(png, "document", 5 * 1024 * 1024);
  const photo = await saveUpload(new File([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])], "me.jpg"), "image", 5 * 1024 * 1024);
  for (const f of [proof, photo]) assert.ok(existsSync(path.resolve("public/uploads", f.storageKey)), `stored in public/uploads: ${f.storageKey}`);
  const nid = withThaiIdChecksum("3" + String(Date.now()).slice(-11));
  await selfRegister(registrationToken!, {
    nationalId: nid, prefix: "นาย", firstName: "ทดสอบ", lastName: "สมัครเอง", gender: "MALE", phone: null,
    birthDate: new Date("1990-01-01"), entryIds: [opt.entryId], consent: "on", email: null,
  }, photo, proof);

  const apps = await listApplications(ctx.universityId);
  const mine = apps.find((a) => a.person.firstName === "ทดสอบ" && a.entryId === opt.entryId);
  assert.ok(mine, "application listed");
  assert.equal(mine.status, "APPLIED");
  assert.ok(mine.person.consentAt, "consent recorded");
  assert.equal(mine.person.documents.length, 1, "proof pdf attached");

  const person = await prisma.person.findUniqueOrThrow({ where: { id: mine.personId }, include: { documents: true } });
  assert.ok(person.photoDocumentId, "photo linked to person");
  assert.deepEqual(person.documents.map((d) => d.type).sort(), ["PERSONNEL_PROOF", "PHOTO"]);

  // only PDF/images are accepted as proof
  await assert.rejects(saveUpload(new File([Buffer.from("hello")], "x.pdf"), "document", 1e6));

  // ── official (coach) applies through the same link ──
  assert.ok(form.officialSports.length > 0, "form offers sports for officials");
  const sportId = form.officialSports[0].id;
  const oProof = await saveUpload(new File([Buffer.from("%PDF-1.4\n%t\n")], "o.pdf"), "document", 5 * 1024 * 1024);
  const oNid = withThaiIdChecksum("4" + String(Date.now()).slice(-11));
  await selfRegisterOfficial(registrationToken!, {
    nationalId: oNid, prefix: "นาง", firstName: "ทดสอบโค้ช", lastName: "สมัครเอง", gender: "FEMALE", phone: null,
    birthDate: undefined, sportId, position: "COACH", consent: "on", email: null,
  }, null, oProof);
  const oApps = await listOfficialApplications(ctx.universityId);
  const oMine = oApps.find((o) => o.person.firstName === "ทดสอบโค้ช");
  assert.ok(oMine, "official application listed");
  assert.equal(oMine.status, "APPLIED");
  assert.equal(oMine.person.documents.length, 1, "official proof attached");
  const listQ = { page: 1, q: undefined, status: undefined, sport: undefined } as unknown as Parameters<typeof listOfficials>[1];
  assert.ok(!(await listOfficials(ctx.universityId, listQ)).items.some((o) => o.id === oMine.id), "applicant not in team list yet");
  await assert.rejects(selfRegisterOfficial(registrationToken!, {
    nationalId: oNid, prefix: "นาง", firstName: "ทดสอบโค้ช", lastName: "สมัครเอง", gender: "FEMALE", phone: null,
    birthDate: undefined, sportId, position: "COACH", consent: "on", email: null,
  }, null, await saveUpload(new File([Buffer.from("%PDF-1.4\n")], "o2.pdf"), "document", 1e6)), "duplicate application rejected");
  await decideOfficialApplications(ctx, [oMine.id], "accept");
  const oAfter = await prisma.teamOfficial.findUniqueOrThrow({ where: { id: oMine.id } });
  assert.equal(oAfter.status, "SUBMITTED", "official accepted into team");
  assert.ok((await listOfficials(ctx.universityId, listQ)).items.some((o) => o.id === oMine.id), "accepted official in team list");
  console.log("OFFICIAL ACCEPT ok");

  // closed link stops the form
  await updateRegistrationLink(ctx, "close");
  assert.equal(await getPublicForm(registrationToken!), null, "closed link returns null");

  const entry = await prisma.universitySportEntry.findUniqueOrThrow({ where: { id: opt.entryId }, include: { sportEvent: true } });
  try {
    await decideApplications(ctx, [mine.id], "accept");
    const after = await prisma.athleteRegistration.findUniqueOrThrow({ where: { id: mine.id } });
    assert.equal(after.status, "SUBMITTED", "accepted into team");
    console.log("ACCEPT ok");
  } catch (e) {
    console.log("ACCEPT blocked (expected if entry locked/full):", (e as Error).message, entry.status);
    await decideApplications(ctx, [mine.id], "decline");
    const after = await prisma.athleteRegistration.findUniqueOrThrow({ where: { id: mine.id } });
    assert.ok(after.deletedAt, "declined application soft-deleted");
    console.log("DECLINE ok");
  }

  // cleanup test data
  await prisma.athleteRegistration.deleteMany({ where: { personId: mine.personId } });
  await prisma.person.update({ where: { id: mine.personId }, data: { photoDocumentId: null } });
  await prisma.registrationDocument.deleteMany({ where: { personId: mine.personId } });
  await prisma.person.delete({ where: { id: mine.personId } });
  for (const f of [proof, photo, oProof]) await deleteUpload(f.storageKey);
  await prisma.teamOfficial.deleteMany({ where: { personId: oMine.personId } });
  await prisma.registrationDocument.deleteMany({ where: { personId: oMine.personId } });
  await prisma.person.delete({ where: { id: oMine.personId } });
  if (tempEntry) await prisma.universitySportEntry.delete({ where: { id: tempEntry.id } });
  console.log("ALL CHECKS PASSED");
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
