import type { ZodError } from "zod";

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; message: string; fieldErrors?: FieldErrors };

export type FormState<T = undefined> = ActionResult<T> | null;

export function ok<T = undefined>(message: string, data?: T): ActionResult<T> {
  return { ok: true, message, data };
}

export function fail(message: string, fieldErrors?: FieldErrors): ActionResult<never> {
  return { ok: false, message, fieldErrors };
}

export function fromZodError(error: ZodError, message = "กรุณาตรวจสอบข้อมูลที่กรอกให้ถูกต้อง"): ActionResult<never> {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return { ok: false, message, fieldErrors };
}

/** Generic, user-friendly fallback (technical details go to the server log only). */
export const GENERIC_ERROR = "ระบบไม่สามารถดำเนินการได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง";

/** Domain error carrying a message that is safe to show to end users. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}

export function toActionError(error: unknown): ActionResult<never> {
  if (error instanceof UserFacingError) return fail(error.message);
  return fail(GENERIC_ERROR);
}

/** Re-throws Next.js control-flow errors (redirect / notFound) so they are not swallowed. */
export function rethrowIfNextError(error: unknown): void {
  if (
    error &&
    typeof error === "object" &&
    "digest" in error &&
    typeof (error as { digest: unknown }).digest === "string" &&
    /^(NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK)/.test((error as { digest: string }).digest)
  ) {
    throw error;
  }
}
