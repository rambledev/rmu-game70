import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createLogger } from "@/lib/logger";

/**
 * "Sign in with Google" (OAuth 2.0 authorization-code flow with PKCE), no extra dependency.
 * Needs GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET from Google Cloud Console, with the redirect URI
 * <APP_URL>/api/auth/google/callback registered there.
 */
const log = createLogger("GoogleOAuth");
export const OAUTH_COOKIE = "tg_google_oauth";

export const isGoogleLoginConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export function redirectUri(requestUrl: string): string {
  return `${(process.env.APP_URL || new URL(requestUrl).origin).replace(/\/$/, "")}/api/auth/google/callback`;
}

const b64url = (b: Buffer) => b.toString("base64url");

/** Authorization URL + the state/verifier pair to keep in a short-lived cookie. */
export function startGoogleLogin(requestUrl: string) {
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(requestUrl),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.toString(), cookie: `${state}.${verifier}` };
}

/** Exchanges the code and returns the Google-verified e-mail (null if Google did not verify it). */
export async function finishGoogleLogin(requestUrl: string, code: string, verifier: string): Promise<string | null> {
  log.start("finishGoogleLogin");
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, code_verifier: verifier, grant_type: "authorization_code", redirect_uri: redirectUri(requestUrl),
      client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  });
  if (!tokenRes.ok) {
    log.error("finishGoogleLogin", "token exchange failed", { status: tokenRes.status });
    return null;
  }
  const { access_token } = (await tokenRes.json()) as { access_token?: string };
  // userinfo is served by Google over TLS for this access token, so its fields need no signature check here.
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${access_token}` } });
  if (!infoRes.ok) {
    log.error("finishGoogleLogin", "userinfo failed", { status: infoRes.status });
    return null;
  }
  const info = (await infoRes.json()) as { email?: string; email_verified?: boolean };
  log.end("finishGoogleLogin", { email: info.email, verified: info.email_verified });
  return info.email && info.email_verified ? info.email.toLowerCase() : null;
}
