/**
 * Thai national ID (13 digits) helpers. Checksum: digit 13 = (11 - (Σ d[i]*(13-i) mod 11)) mod 10
 */

export function normalizeNationalId(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

export function isValidThaiNationalId(raw: string): boolean {
  const id = normalizeNationalId(raw);
  if (!/^\d{13}$/.test(id)) return false;
  if (id[0] === "0") return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(id[i]) * (13 - i);
  const check = (11 - (sum % 11)) % 10;
  return check === Number(id[12]);
}

/** Generates a checksum-valid ID from a 12-digit prefix (used by seed data). */
export function withThaiIdChecksum(first12: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (13 - i);
  return first12 + String((11 - (sum % 11)) % 10);
}

/** Masked display: x-xxxx-xxxx1-23-4 — only the last 4 digits are shown. */
export function maskNationalId(last4: string): string {
  const l = last4.padStart(4, "x");
  return `x-xxxx-xxxx${l[0]}-${l.slice(1, 3)}-${l[3]}`;
}

export function formatNationalId(id: string): string {
  const d = normalizeNationalId(id);
  if (d.length !== 13) return d;
  return `${d[0]}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d[12]}`;
}
