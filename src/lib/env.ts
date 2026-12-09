import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  PII_ENCRYPTION_KEY: z.string().min(40, "PII_ENCRYPTION_KEY must be a base64-encoded 32-byte key"),
  PII_HASH_KEY: z.string().min(32, "PII_HASH_KEY must be at least 32 characters"),
  UPLOAD_DIR: z.string().default("./public/uploads"),
  APP_URL: z.string().default("http://localhost:3000"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/** Validated environment variables (lazy, so build steps without env still work). */
export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    console.error("[Env][getEnv] ERROR invalid environment", { issues });
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  cached = parsed.data;
  return cached;
}
