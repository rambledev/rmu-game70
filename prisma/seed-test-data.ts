/**
 * TEST DATA ONLY — every active university enters every sport event, with the
 * minimum number of athletes, all already APPROVED, so competition schedules
 * can be generated and tried out.
 *
 *   npm run db:test-data          create (idempotent: existing entries are left alone)
 *   npm run db:test-data:clear    remove everything this script created (and schedules using it)
 *   npm run db:test-data:fix-names  give test persons that share a full name a new, unused one
 *
 * Rows are marked with entry.reviewNote = TEST_MARK; real data is never touched.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { encryptPII, hashNationalId } from "../src/lib/crypto";
import { withThaiIdChecksum } from "../src/lib/thai-id";

const TEST_MARK = "[TEST-DATA] ข้อมูลทดสอบจัดตารางการแข่งขัน";
const log = (fn: string, msg: string, ctx?: unknown) => console.log(`[TestData][${fn}] ${msg}`, ctx ?? "");

if (!process.env.DATABASE_URL) throw new Error("[TestData] DATABASE_URL is required");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// 40 × 50 = 2,000 full names per gender; pickName() never hands out one already in use.
const FIRST_M = [
  "สมชาย", "ธนากร", "วีรพล", "ณัฐพงษ์", "อนุชา", "กิตติพัฒน์", "ศุภชัย", "ปิยะ", "ชยพล", "เอกชัย",
  "ธีรวัฒน์", "พงศกร", "ภานุวัฒน์", "อภิสิทธิ์", "จักรพันธ์", "ณัฐวุฒิ", "ธนพล", "วรวุฒิ", "สุรเชษฐ์", "กฤษดา",
  "ชัยวัฒน์", "ทศพล", "นพดล", "ประเสริฐ", "พีรพัฒน์", "ภูมิพัฒน์", "รัฐพล", "วิทยา", "ศักดิ์ดา", "สิทธิชัย",
  "อดิศักดิ์", "อรรถพล", "ก้องภพ", "คมสันต์", "จิรายุ", "ณัฐกิตติ์", "ธวัชชัย", "บุญเลิศ", "ปกรณ์", "ยุทธนา",
];
const FIRST_F = [
  "สมหญิง", "กมลวรรณ", "ปวีณา", "ศิริพร", "นภัสสร", "จิราพร", "วรรณา", "อรุณี", "พิมพ์ชนก", "สุดารัตน์",
  "กัญญารัตน์", "ขวัญใจ", "จันทร์เพ็ญ", "ชลธิชา", "ณัฐธิดา", "ดวงใจ", "ธิดารัตน์", "นันทนา", "ประภาพร", "พรทิพย์",
  "เพ็ญศรี", "มณีรัตน์", "รัชนี", "ลัดดา", "วิไลวรรณ", "ศศิธร", "สุภาพร", "อัญชลี", "อารีรัตน์", "เกศินี",
  "ชุติมา", "ณิชาภา", "ทิพวรรณ", "นงลักษณ์", "ปิยะนุช", "พัชรินทร์", "ภัทราวดี", "รุ่งนภา", "วาสนา", "สายสุนีย์",
];
const LAST = [
  "ใจดี", "ทองดี", "ศรีสุข", "มีชัย", "บุญมา", "แก้วกล้า", "พรหมมา", "สายทอง", "ชัยมงคล", "รุ่งเรือง",
  "ศรีสวัสดิ์", "แสงทอง", "บุญเรือง", "ทองคำ", "สุขสวัสดิ์", "จันทร์หอม", "พิมพ์ดี", "วงศ์ใหญ่", "ศรีบุญ", "คำแก้ว",
  "ภูมิใจ", "สมบูรณ์", "อินทร์แก้ว", "ประเสริฐสุข", "นามวงศ์", "ไชยวงศ์", "บุญประเสริฐ", "เพชรรัตน์", "สีหะวงศ์", "ศรีจันทร์",
  "มั่นคง", "ทองสุข", "เจริญผล", "แสนสุข", "ดวงดี", "คำมา", "พลศักดิ์", "ศรีวงศ์", "ยอดยิ่ง", "ทองประเสริฐ",
  "นาคสุข", "บัวขาว", "ผาสุข", "วิเศษศรี", "สุวรรณรัตน์", "อุดมสุข", "กองแก้ว", "ชาญชัย", "ธรรมวงศ์", "หอมจันทร์",
];

/** Next full name (by gender) not in `used`; records it. */
function pickName(male: boolean, used: Set<string>, cursor: { M: number; F: number }) {
  const first = male ? FIRST_M : FIRST_F;
  const key = male ? "M" : "F";
  for (let n = 0; n < first.length * LAST.length; n++, cursor[key]++) {
    const i = cursor[key] % (first.length * LAST.length);
    // Walk first names fastest so neighbours in a team differ in both first and last name.
    const firstName = first[i % first.length];
    const lastName = LAST[(i + Math.floor(i / first.length)) % LAST.length];
    if (!used.has(`${firstName} ${lastName}`)) {
      used.add(`${firstName} ${lastName}`);
      cursor[key]++;
      return { firstName, lastName };
    }
  }
  throw new Error(`[TestData][pickName] name pool exhausted (${key})`);
}

const loadUsedNames = async () => new Set((await prisma.person.findMany({ select: { firstName: true, lastName: true } })).map((p) => `${p.firstName} ${p.lastName}`));

async function create() {
  log("create", "START");
  const [universities, events] = await Promise.all([
    prisma.university.findMany({ where: { deletedAt: null, isActive: true }, orderBy: { code: "asc" } }),
    prisma.sportEvent.findMany({ where: { deletedAt: null }, orderBy: [{ sport: { sortOrder: "asc" } }, { sortOrder: "asc" }] }),
  ]);
  const now = new Date();
  const used = await loadUsedNames();
  const cursor = { M: 0, F: 0 };
  let entries = 0;
  let persons = 0;

  for (const [ui, u] of universities.entries()) {
    for (const [ei, e] of events.entries()) {
      const exists = await prisma.universitySportEntry.findUnique({ where: { universityId_sportEventId: { universityId: u.id, sportEventId: e.id } } });
      if (exists) continue;

      await prisma.$transaction(async (tx) => {
        const entry = await tx.universitySportEntry.create({
          data: { universityId: u.id, sportEventId: e.id, status: "APPROVED", submittedAt: now, reviewedAt: now, reviewNote: TEST_MARK },
        });
        const people = Array.from({ length: e.minAthletes }, (_, k) => {
          const male = e.gender === "MALE" || ((e.gender === "MIXED" || e.gender === "OPEN") && k % 2 === 0);
          // Unique, valid-checksum test IDs: 9 + uni(2) + event(3) + athlete(3) + 000.
          const nid = withThaiIdChecksum(`9${String(ui).padStart(2, "0")}${String(ei).padStart(3, "0")}${String(k).padStart(3, "0")}000`);
          return {
            universityId: u.id,
            nationalIdHash: hashNationalId(nid),
            nationalIdEnc: encryptPII(nid),
            nationalIdLast4: nid.slice(-4),
            prefix: male ? "นาย" : "นางสาว",
            ...pickName(male, used, cursor),
            gender: male ? ("MALE" as const) : ("FEMALE" as const),
            // Age 46 satisfies every event's minimum age (max in data: 35).
            birthDate: new Date(Date.UTC(1980, k % 12, 1 + (ei % 27))),
            isMock: true,
          };
        });
        const created = await tx.person.createManyAndReturn({ data: people, select: { id: true }, skipDuplicates: true });
        await tx.athleteRegistration.createMany({
          data: created.map((p) => ({ universityId: u.id, personId: p.id, entryId: entry.id, status: "APPROVED" as const, reviewedAt: now })),
        });
        persons += created.length;
      });
      entries++;
    }
    log("create", `university ${u.code} done`, { entries, persons });
  }
  log("create", "END", { universities: universities.length, events: events.length, newEntries: entries, newPersons: persons });
}

async function clear() {
  log("clear", "START");
  const testEntries = await prisma.universitySportEntry.findMany({ where: { reviewNote: TEST_MARK }, select: { id: true } });
  const entryIds = testEntries.map((e) => e.id);
  if (entryIds.length === 0) {
    log("clear", "END nothing to remove");
    return;
  }
  await prisma.$transaction(
    async (tx) => {
      // Schedules referencing test teams go first (matches/participants restrict entry deletion).
      const comps = await tx.competition.findMany({
        where: {
          OR: [
            { matches: { some: { OR: [{ homeEntryId: { in: entryIds } }, { awayEntryId: { in: entryIds } }, { winnerEntryId: { in: entryIds } }] } } },
            { stages: { some: { participants: { some: { entryId: { in: entryIds } } } } } },
          ],
        },
        select: { id: true },
      });
      await tx.competition.deleteMany({ where: { id: { in: comps.map((c) => c.id) } } });
      const regs = await tx.athleteRegistration.findMany({ where: { entryId: { in: entryIds } }, select: { personId: true } });
      const personIds = [...new Set(regs.map((r) => r.personId))];
      await tx.athleteRegistration.deleteMany({ where: { entryId: { in: entryIds } } });
      // Only persons with nothing else attached (the script never shares persons with real data).
      const removable = await tx.person.findMany({
        where: { id: { in: personIds }, registrations: { none: {} }, officialRoles: { none: {} }, documents: { none: {} } },
        select: { id: true },
      });
      await tx.person.deleteMany({ where: { id: { in: removable.map((p) => p.id) } } });
      await tx.universitySportEntry.deleteMany({ where: { id: { in: entryIds } } });
      log("clear", "END", { competitions: comps.length, entries: entryIds.length, persons: removable.length });
    },
    { timeout: 120_000 },
  );
}

/** Renames test persons whose full name is already taken; the first holder of each name keeps it, real data is never touched. */
async function fixNames() {
  log("fixNames", "START");
  const testIds = new Set(
    (await prisma.athleteRegistration.findMany({ where: { entry: { reviewNote: TEST_MARK } }, select: { personId: true } })).map((r) => r.personId),
  );
  const persons = await prisma.person.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, gender: true, firstName: true, lastName: true } });
  // Real persons' names are reserved first so they never need to change.
  const used = new Set(persons.filter((p) => !testIds.has(p.id)).map((p) => `${p.firstName} ${p.lastName}`));
  const cursor = { M: 0, F: 0 };
  const renames: { id: string; firstName: string; lastName: string }[] = [];
  for (const p of persons) {
    if (!testIds.has(p.id)) continue;
    const name = `${p.firstName} ${p.lastName}`;
    if (!used.has(name)) used.add(name);
    else renames.push({ id: p.id, ...pickName(p.gender === "MALE", used, cursor) });
  }
  for (let i = 0; i < renames.length; i += 200) {
    await prisma.$transaction(renames.slice(i, i + 200).map(({ id, ...name }) => prisma.person.update({ where: { id }, data: name })));
  }
  log("fixNames", "END", { testPersons: testIds.size, renamed: renames.length });
}

(process.argv.includes("--clear") ? clear() : process.argv.includes("--fix-names") ? fixNames() : create())
  .catch((error) => {
    console.error("[TestData][main] ERROR", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
