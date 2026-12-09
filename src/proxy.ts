import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic gate only: redirects requests without a session cookie to /login.
 * The real authentication/authorization check happens server-side in the
 * Data Access Layer (src/lib/auth.ts) on every page, action and route handler.
 */
const SESSION_COOKIE = "tg_session";

export function proxy(request: NextRequest) {
  // Uploads live in public/uploads but hold personal data: never serve them as
  // static files. They are only readable through the authorised /api/files/[id].
  if (request.nextUrl.pathname.startsWith("/uploads")) {
    console.warn("[Proxy][proxy] blocked direct upload access", { path: request.nextUrl.pathname });
    return new NextResponse("ไม่พบไฟล์", { status: 404 });
  }
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  if (!hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/dashboard/:path*", "/sports/:path*", "/athletes/:path*", "/officials/:path*", "/submissions/:path*", "/applications/:path*", "/change-password", "/uploads/:path*", "/livescore/:path*", "/results/:path*", "/me/:path*", "/me", "/team/:path*", "/team"],
};
