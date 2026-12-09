/**
 * Initial venues (idempotent by name); coordinates come from the Google Maps pins. Photos are added in /admin/venues.
 * Run: npm run db:venues
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const VENUES = [
  { name: "สนามอรุณปรีดีดิลก", description: "สนาม 3 มหาวิทยาลัยราชภัฏมหาสารคาม — ฟุตบอล 11 คน", sports: ["SP001"], mapUrl: "https://maps.app.goo.gl/7WadMdJqLTeQHoSh7", latitude: 16.1986816, longitude: 103.2737059 },
  { name: "Winner Snooker", description: "ข้างโรงแรมตักสิลานคร", sports: ["SP015"], mapUrl: "https://maps.app.goo.gl/LqEjjiNBj7xEbok67", latitude: 16.1792061, longitude: 103.3054233 },
  { name: "ยิมเนเซียม มรม.", description: "ชั้น 4 มหาวิทยาลัยราชภัฏมหาสารคาม", sports: ["SP004"], mapUrl: "https://maps.app.goo.gl/WenLCoYHy2H2KiDL9", latitude: 16.1999708, longitude: 103.2753214 },
];

async function main() {
  console.log("[SeedVenues][main] START", { count: VENUES.length });
  for (const v of VENUES) {
    const sports = await prisma.sport.findMany({ where: { code: { in: v.sports }, deletedAt: null }, select: { id: true } });
    const exists = await prisma.venue.findUnique({ where: { name: v.name } });
    if (exists) {
      console.log("[SeedVenues][main] skip existing", { name: v.name });
      continue;
    }
    const now = new Date();
    await prisma.venue.create({ data: { name: v.name, description: v.description, mapUrl: v.mapUrl, latitude: v.latitude, longitude: v.longitude, createdAt: now, updatedAt: now, sports: { connect: sports } } });
    console.log("[SeedVenues][main] created", { name: v.name, sports: sports.length });
  }
  console.log("[SeedVenues][main] END");
}

main()
  .catch((error) => {
    console.error("[SeedVenues][main] ERROR", { error });
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
