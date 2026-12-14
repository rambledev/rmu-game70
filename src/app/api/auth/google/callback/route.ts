import { NextResponse, type NextRequest } from "next/server";
import { createLogger } from "@/lib/logger";
import { createSession, homePathFor } from "@/lib/auth";
import { UserFacingError } from "@/lib/action-result";
import { finishGoogleLogin, OAUTH_COOKIE } from "@/lib/google-oauth";
import { accountForVerifiedEmail } from "@/services/person-login.service";

const log = createLogger("GoogleCallbackRoute");

const back = (request: NextRequest, reason: string) => {
  const res = NextResponse.redirect(new URL(`/backend/login?google=${reason}`, request.url));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth/google" });
  return res;
};

/** Google sends the user back here: check state, get the verified e-mail, sign the person in. */
export async function GET(request: NextRequest) {
  log.start("GET");
  const params = request.nextUrl.searchParams;
  const [state, verifier] = (request.cookies.get(OAUTH_COOKIE)?.value ?? "").split(".");
  const code = params.get("code");
  if (!code || !state || !verifier || params.get("state") !== state) {
    log.warn("GET", "invalid state or missing code", { error: params.get("error") });
    return back(request, "failed");
  }
  try {
    const email = await finishGoogleLogin(request.url, code, verifier);
    if (!email) return back(request, "failed");
    const { userId, role } = await accountForVerifiedEmail(email);
    await createSession(userId, false);
    log.end("GET", { userId, role });
    const res = NextResponse.redirect(new URL(homePathFor({ role }), request.url));
    res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth/google" });
    return res;
  } catch (error) {
    log.error("GET", "Google sign-in failed", { error });
    return back(request, error instanceof UserFacingError && /ไม่พบอีเมล/.test(error.message) ? "unknown" : error instanceof UserFacingError && /ระงับ/.test(error.message) ? "suspended" : error instanceof UserFacingError ? "norole" : "failed");
  }
}
