import { test } from "node:test";
import assert from "node:assert/strict";
import { coordsFromMapsUrl, isGoogleMapsUrl } from "../src/lib/geo";

test("google maps link detection", () => {
  assert.ok(isGoogleMapsUrl("https://www.google.com/maps/place/X/@16.2,103.2,17z"));
  assert.ok(isGoogleMapsUrl("https://maps.app.goo.gl/AbC123"));
  assert.ok(isGoogleMapsUrl("https://maps.google.co.th/?q=16.2,103.2"));
  assert.ok(isGoogleMapsUrl("https://goo.gl/maps/xyz"));
  assert.ok(!isGoogleMapsUrl("http://www.google.com/maps/@1,2"), "https only");
  assert.ok(!isGoogleMapsUrl("https://evil.com/maps?google.com"));
  assert.ok(!isGoogleMapsUrl("https://www.google.com/search?q=x"));
  assert.ok(!isGoogleMapsUrl("javascript:alert(1)"));
});

test("coordinates from maps links", () => {
  // The pin (!3d!4d) wins over the camera position (@).
  assert.deepEqual(coordsFromMapsUrl("https://www.google.com/maps/place/A/@16.20,103.20,17z/data=!3m1!4b1!4m6!3m5!3d16.2468!4d103.2521"), { latitude: 16.2468, longitude: 103.2521 });
  assert.deepEqual(coordsFromMapsUrl("https://maps.google.com/?q=16.1,103.3"), { latitude: 16.1, longitude: 103.3 });
  assert.deepEqual(coordsFromMapsUrl("https://www.google.com/maps/@16.5,-103.25,15z"), { latitude: 16.5, longitude: -103.25 });
  assert.equal(coordsFromMapsUrl("https://maps.app.goo.gl/AbC123"), null);
  assert.equal(coordsFromMapsUrl("https://www.google.com/maps/@95,10,15z"), null);
});

test("fixture venue → saved venue + directions", async () => {
  const { findVenue, directionsUrl } = await import("../src/lib/geo");
  const venues = [
    { name: "สนาม", mapUrl: null, latitude: null, longitude: null },
    { name: "Winner Snooker", mapUrl: "https://maps.app.goo.gl/x", latitude: 16.17, longitude: 103.3 },
    { name: "ยิม", mapUrl: "https://maps.app.goo.gl/y", latitude: null, longitude: null },
  ];
  assert.equal(findVenue("Winner Snooker 3", venues)?.name, "Winner Snooker");
  assert.equal(findVenue("Winner Snooker", venues)?.name, "Winner Snooker");
  assert.equal(findVenue("Winner Snookers", venues), null);
  assert.equal(findVenue(null, venues), null);
  const withSport = [{ ...venues[1], sportIds: ["sp-snooker"] }];
  assert.equal(findVenue(null, withSport, "sp-snooker")?.name, "Winner Snooker", "no venue text → the sport's venue");
  assert.equal(findVenue("", withSport, "sp-other"), null);
  assert.equal(findVenue("สนามอื่น", withSport, "sp-snooker"), null, "typed venue that is not saved → no guess");
  assert.equal(directionsUrl(venues[1]), "https://www.google.com/maps/dir/?api=1&destination=16.17,103.3");
  assert.equal(directionsUrl(venues[2]), "https://maps.app.goo.gl/y");
  assert.equal(directionsUrl(venues[0]), null);
});
