import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt } from "node:crypto";

/**
 * Crypto helpers shared by the app and the seed script.
 * Keys are read from process.env directly so this module has no Next.js deps.
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`[Crypto] Missing environment variable ${name}`);
  return value;
}

function encryptionKey(): Buffer {
  const key = Buffer.from(requireEnv("PII_ENCRYPTION_KEY"), "base64");
  if (key.length !== 32) throw new Error("[Crypto] PII_ENCRYPTION_KEY must decode to 32 bytes");
  return key;
}

/** Random URL-safe session token (256-bit). */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** SHA-256 hex digest — used to store session tokens (never the raw token). */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Keyed blind index for national IDs, enabling duplicate checks without plaintext. */
export function hashNationalId(nationalId: string): string {
  return createHmac("sha256", requireEnv("PII_HASH_KEY")).update(nationalId).digest("hex");
}

/** AES-256-GCM encryption. Output: base64(iv).base64(tag).base64(ciphertext) */
export function encryptPII(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(".");
}

export function decryptPII(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("[Crypto] Malformed encrypted payload");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}

const PW_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const PW_LOWER = "abcdefghijkmnpqrstuvwxyz";
const PW_DIGIT = "23456789";
const PW_SYMBOL = "!@#$%*-_";

/** Cryptographically random password with all character classes (no look-alike chars). */
export function generatePassword(length = 14): string {
  const all = PW_UPPER + PW_LOWER + PW_DIGIT + PW_SYMBOL;
  const chars = [
    PW_UPPER[randomInt(PW_UPPER.length)],
    PW_LOWER[randomInt(PW_LOWER.length)],
    PW_DIGIT[randomInt(PW_DIGIT.length)],
    PW_SYMBOL[randomInt(PW_SYMBOL.length)],
  ];
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
