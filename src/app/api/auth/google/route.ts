import { NextResponse } from "next/server";
import { createLogger } from "@/lib/logger";
import { isGoogleLoginConfigured, OAUTH_COOKIE, startGoogleLogin } from "@/lib/google-oauth";

const log = createLogger("GoogleLoginRoute");

/** Starts "Sign in with Google": state + PKCE verifier in a 10-minute cookie, then off to Google. */
export async function GET(request: Request) {
  log.start("GET");
  if (!isGoogleLoginConfigured()) {
    log.warn("GET", "Google login not configured");
    return NextResponse.redirect(new URL("/backend/login?google=unavailable", request.url));
  }
  const { url, cookie } = startGoogleLogin(request.url);
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_COOKIE, cookie, { httpOnly: true, sameSite: "lax", secure: new URL(request.url).protocol === "https:", path: "/api/auth/google", maxAge: 600 });
  log.end("GET");
  return res;
}
