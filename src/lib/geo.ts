/** Google Maps link helpers (no network: short links keep their URL but give no coordinates). */
const MAPS_HOSTS = /^(?:www\.)?google\.[a-z.]+$|^maps\.google\.[a-z.]+$|^maps\.app\.goo\.gl$|^goo\.gl$/;

export function isGoogleMapsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || !MAPS_HOSTS.test(u.hostname)) return false;
    if (u.hostname === "goo.gl") return u.pathname.startsWith("/maps");
    if (/^(?:www\.)?google\./.test(u.hostname)) return u.pathname.startsWith("/maps");
    return true;
  } catch {
    return false;
  }
}

const inRange = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** Coordinates written in a full Google Maps link: !3d<lat>!4d<lng> (the pin), ?q=/ll=/query=lat,lng, or @lat,lng (the view). */
export function coordsFromMapsUrl(raw: string): { latitude: number; longitude: number } | null {
  let text: string;
  try {
    text = decodeURIComponent(raw);
  } catch {
    text = raw;
  }
  const num = "(-?\\d{1,3}(?:\\.\\d+)?)";
  const patterns = [new RegExp(`!3d${num}!4d${num}`), new RegExp(`[?&](?:q|ll|query|destination)=${num},\\s*${num}`), new RegExp(`@${num},${num}`)];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const [lat, lng] = [Number(m[1]), Number(m[2])];
      if (inRange(lat, lng)) return { latitude: lat, longitude: lng };
    }
  }
  return null;
}

export interface VenuePin {
  name: string;
  /** Sports that use this venue (fallback when a fixture has no venue text). */
  sportIds?: string[];
  mapUrl: string | null;
  latitude: number | null;
  longitude: number | null;
}

/** Saved venue a fixture's free-text venue refers to: exact name, or name + court ("Winner Snooker 2"); no text → the sport's venue. */
export function findVenue(text: string | null | undefined, venues: VenuePin[], sportId?: string): VenuePin | null {
  if (!text?.trim()) return sportId ? (venues.find((v) => v.sportIds?.includes(sportId)) ?? null) : null;
  const t = text.trim();
  const hits = venues.filter((v) => t === v.name || t.startsWith(`${v.name} `));
  return hits.sort((a, b) => b.name.length - a.name.length)[0] ?? null;
}

/** Google Maps turn-by-turn link (opens the Maps app on phones); falls back to the saved link. */
export function directionsUrl(v: VenuePin): string | null {
  if (v.latitude != null && v.longitude != null) return `https://www.google.com/maps/dir/?api=1&destination=${v.latitude},${v.longitude}`;
  return v.mapUrl;
}
