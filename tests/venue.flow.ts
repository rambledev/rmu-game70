/**
 * Venue CRUD + photo handling + coordinate validation against the dev DB.
 * Run: node --conditions=react-server --import tsx tests/venue.flow.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { venueSchema } from "@/lib/validations/admin";
import { deleteVenue, getVenue, getVenueImage, saveVenue } from "@/services/admin/venue.service";
import { readUpload } from "@/lib/storage";

const png = () => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])], "v.png", { type: "image/png" });

async function main() {
  const adminUser = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
  const admin = { id: adminUser.id, role: "ADMIN" } as SessionUser;
  const sport = await prisma.sport.findFirstOrThrow({ where: { code: "SP001" } });
  const name = `test-venue-${Date.now()}`;
  let id: string | null = null;
  try {
    // validation: both coordinates or neither, ranges
    assert.equal(venueSchema.safeParse({ name, latitude: "16.2", longitude: "" }).success, false);
    assert.equal(venueSchema.safeParse({ name, latitude: "95", longitude: "103" }).success, false);
    const input = venueSchema.parse({ name, description: "รายละเอียด", latitude: "16.24", longitude: "103.25", sportIds: [sport.id] });

    const created = await saveVenue(admin, null, input, png());
    id = created.id;
    const v = await getVenue(id);
    assert.equal(v!.latitude, 16.24);
    assert.deepEqual(v!.sports.map((s) => s.id), [sport.id]);
    const img = await getVenueImage(id);
    assert.ok(img && (await readUpload(img.storageKey)).length > 0, "photo stored");

    await assert.rejects(saveVenue(admin, null, input, null), /มีสนามชื่อนี้อยู่แล้ว/);
    await assert.rejects(saveVenue(admin, id, input, new File([new Uint8Array([1, 2, 3])], "x.txt")), /รองรับเฉพาะไฟล์รูปภาพ/);

    // edit: clear sports + coordinates, remove photo → file deleted
    await saveVenue(admin, id, venueSchema.parse({ name, latitude: "", longitude: "", removeImage: "on" }), null);
    const edited = await getVenue(id);
    assert.equal(edited!.latitude, null);
    assert.equal(edited!.sports.length, 0);
    assert.equal(await getVenueImage(id), null);
    await assert.rejects(readUpload(img.storageKey));

    // Google Maps link: stored, fills empty coordinates; non-Google links rejected
    assert.equal(venueSchema.safeParse({ name, mapUrl: "https://evil.example/maps" }).success, false);
    const link = "https://www.google.com/maps/place/X/@16.2,103.2,17z/data=!3d16.2468!4d103.2521";
    await saveVenue(admin, id, venueSchema.parse({ name, mapUrl: link }), null);
    const linked = await getVenue(id);
    assert.equal(linked!.mapUrl, link);
    assert.deepEqual([linked!.latitude, linked!.longitude], [16.2468, 103.2521]);
    await saveVenue(admin, id, venueSchema.parse({ name, mapUrl: "https://maps.app.goo.gl/AbC123", latitude: "16.3", longitude: "103.3" }), null);
    assert.equal((await getVenue(id))!.latitude, 16.3, "typed coordinates win");

    await deleteVenue(admin, id);
    assert.equal(await getVenue(id), null);
    id = null;
    assert.ok(await prisma.auditLog.findFirst({ where: { action: "VENUE_DELETED", entityId: created.id } }));
    console.log("venue flow OK");
  } finally {
    if (id) await prisma.venue.delete({ where: { id } }).catch(() => undefined);
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
