import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id password hashing (OWASP recommended parameters: m=19MiB, t=2, p=1).
 * Algorithm 2 = Argon2id in @node-rs/argon2.
 */
const ARGON2_OPTIONS = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch (error) {
    console.error("[Password][verifyPassword] ERROR verify failed", { error });
    return false;
  }
}

/** A valid Argon2id hash used to equalise timing when a username does not exist. */
let dummyHash: string | null = null;
export async function getDummyHash(): Promise<string> {
  if (!dummyHash) dummyHash = await hashPassword("dummy-password-for-timing-equalisation");
  return dummyHash;
}
