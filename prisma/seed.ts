/**
 * TAKASILA GAMES 2027 — idempotent seed script.
 *
 *  - Upserts master data (universities, sports, events, settings).
 *  - Creates accounts ONLY if they do not exist. New accounts get a random
 *    initial password (Argon2id-hashed in DB) that is written once to a
 *    git-ignored credentials file (chmod 600). Existing passwords are never reset.
 *  - Never creates registration data: athletes/officials are entered by universities.
 *
 * Env: DATABASE_URL, PII_ENCRYPTION_KEY, PII_HASH_KEY (required)
 *      SEED_ADMIN_USERNAME (default "admin"), SEED_ADMIN_PASSWORD (optional)
 *      SEED_CREDENTIALS_FILE (default ./credentials/initial-credentials.csv)
 */
import "dotenv/config";
import { chmod, mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { generatePassword } from "../src/lib/crypto";
import { hashPassword } from "../src/lib/password";
import { SPORT_COMPETITION_FORMATS, scoringTypeFor, SPORTS, UNIVERSITIES } from "./seed-data";

const log = (fn: string, msg: string, ctx?: unknown) => console.log(`[Seed][${fn}] ${msg}`, ctx ?? "");

if (!process.env.DATABASE_URL) throw new Error("[Seed] DATABASE_URL is required");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

interface NewCredential {
  code: string;
  university: string;
  username: string;
  password: string;
  role: string;
}

async function seedSettings() {
  log("seedSettings", "START");
  const defaults: { key: string; value: boolean | string | number; description: string }[] = [
    { key: "announcement", value: "ระบบเปิดรับลงทะเบียน TAKASILA GAMES 2027", description: "ประกาศบนหน้า Dashboard" },
    { key: "max_upload_mb", value: 2, description: "ขนาดไฟล์อัปโหลดสูงสุด (MB)" },
  ];
  for (const s of defaults) {
    await prisma.systemSetting.upsert({ where: { key: s.key }, update: {}, create: s });
  }
  log("seedSettings", "END", { count: defaults.length });
}

async function seedUniversities() {
  log("seedUniversities", "START");
  for (const u of UNIVERSITIES) {
    const { username: _username, ...data } = u;
    void _username;
    await prisma.university.upsert({
      where: { code: u.code },
      update: { nameTh: u.nameTh, nameEn: u.nameEn, province: u.province },
      create: data,
    });
  }
  log("seedUniversities", "END", { count: UNIVERSITIES.length });
}

async function seedAccounts(): Promise<NewCredential[]> {
  log("seedAccounts", "START");
  const created: NewCredential[] = [];

  const adminUsername = (process.env.SEED_ADMIN_USERNAME || "admin").toLowerCase();
  const existingAdmin = await prisma.user.findUnique({ where: { username: adminUsername } });
  if (!existingAdmin) {
    const password = process.env.SEED_ADMIN_PASSWORD || generatePassword(16);
    await prisma.user.create({
      data: {
        username: adminUsername,
        passwordHash: await hashPassword(password),
        displayName: "ผู้ดูแลระบบส่วนกลาง",
        role: "ADMIN",
        mustChangePassword: true,
      },
    });
    created.push({ code: "-", university: "ผู้ดูแลระบบส่วนกลาง", username: adminUsername, password, role: "ADMIN" });
  }

  const scorerUsername = (process.env.SEED_SCORER_USERNAME || "scorer").toLowerCase();
  if (!(await prisma.user.findUnique({ where: { username: scorerUsername } }))) {
    const password = generatePassword(14);
    await prisma.user.create({
      data: { username: scorerUsername, passwordHash: await hashPassword(password), displayName: "ผู้บันทึกสกอร์", role: "LIVESCORE", mustChangePassword: true },
    });
    created.push({ code: "-", university: "ผู้บันทึกสกอร์", username: scorerUsername, password, role: "LIVESCORE" });
  }

  for (const u of UNIVERSITIES) {
    const exists = await prisma.user.findUnique({ where: { username: u.username } });
    if (exists) continue;
    const university = await prisma.university.findUniqueOrThrow({ where: { code: u.code } });
    const password = generatePassword(14);
    await prisma.user.create({
      data: {
        username: u.username,
        passwordHash: await hashPassword(password),
        displayName: `ผู้ประสานงาน ${u.nameTh}`,
        role: "UNIVERSITY_ADMIN",
        universityId: university.id,
        mustChangePassword: true,
      },
    });
    created.push({ code: u.code, university: u.nameTh, username: u.username, password, role: "UNIVERSITY_ADMIN" });
  }
  log("seedAccounts", "END", { newAccounts: created.length });
  return created;
}

async function writeCredentialsFile(creds: NewCredential[]) {
  log("writeCredentialsFile", "START", { count: creds.length });
  if (creds.length === 0) {
    log("writeCredentialsFile", "END no new accounts — no file written");
    return;
  }
  let file = path.resolve(process.env.SEED_CREDENTIALS_FILE || "./credentials/initial-credentials.csv");
  const exists = await access(file).then(() => true).catch(() => false);
  if (exists) file = file.replace(/\.csv$/, `-${Date.now()}.csv`);
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = [
    "code,university,username,initial_password,role",
    ...creds.map((c) => [c.code, c.university, c.username, c.password, c.role].map(esc).join(",")),
  ];
  await writeFile(file, "﻿" + lines.join("\n") + "\n", { mode: 0o600 });
  await chmod(file, 0o600);
  log("writeCredentialsFile", "END credentials written (deliver securely, then delete)", { file });
}

async function seedSports() {
  log("seedSports", "START");
  let eventCount = 0;
  for (const [i, s] of SPORTS.entries()) {
    const sport = await prisma.sport.upsert({
      where: { code: s.code },
      update: {},
      create: {
        code: s.code,
        nameTh: s.nameTh,
        nameEn: s.nameEn,
        maxEventsPerAthlete: s.maxEventsPerAthlete,
        maxOfficials: s.maxOfficials,
        sortOrder: i + 1,
        competitionFormats: SPORT_COMPETITION_FORMATS[s.code] ?? ["MANUAL"],
      },
    });
    // Fill formats once for sports created before this column existed; never overwrite admin edits.
    if (sport.competitionFormats.length === 1 && sport.competitionFormats[0] === "MANUAL" && SPORT_COMPETITION_FORMATS[s.code]) {
      await prisma.sport.update({ where: { id: sport.id }, data: { competitionFormats: SPORT_COMPETITION_FORMATS[s.code] } });
    }
    for (const [j, e] of s.events.entries()) {
      const code = `${s.code}-${String(j + 1).padStart(2, "0")}`;
      await prisma.sportEvent.upsert({
        where: { code },
        update: {},
        create: {
          sportId: sport.id,
          code,
          nameTh: e.nameTh,
          gender: e.gender,
          format: e.format,
          minAthletes: e.min,
          maxAthletes: e.max,
          minAge: e.minAge ?? null,
          sortOrder: j + 1,
          scoringType: scoringTypeFor(s.code, e.nameTh),
        },
      });
      eventCount++;
    }
  }
  log("seedSports", "END", { sports: SPORTS.length, events: eventCount });
}

async function main() {
  log("main", "START");
  await seedSettings();
  await seedUniversities();
  const creds = await seedAccounts();
  await writeCredentialsFile(creds);
  await seedSports();

  const [u, us, s, e, en, p, ar, to] = await Promise.all([
    prisma.university.count(), prisma.user.count(), prisma.sport.count(), prisma.sportEvent.count(),
    prisma.universitySportEntry.count(), prisma.person.count(), prisma.athleteRegistration.count(), prisma.teamOfficial.count(),
  ]);
  log("main", "END totals", { universities: u, users: us, sports: s, events: e, entries: en, persons: p, athleteRegistrations: ar, teamOfficials: to });
}

main()
  .catch((error) => {
    console.error("[Seed][main] ERROR", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
