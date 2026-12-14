import type { NextConfig } from "next";

/**
 * Security headers applied to every response.
 * CSP allows 'unsafe-inline' scripts because Next.js injects inline bootstrap
 * scripts; all other sources are restricted to self.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "base-uri 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  // Every page in this system is per-session and dynamic, so the Cache
  // Components model is disabled (see docs/decisions.md, D-002).
  cacheComponents: false,
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2"],
  experimental: {
    // Two root layouts (public site "/" and "/backend"), so unmatched URLs need a global 404.
    globalNotFound: true,
    serverActions: {
      // Self-registration sends a photo + proof (each capped at 5 MB in application code).
      bodySizeLimit: "11mb",
    },
  },
  // Every page moved under /backend; old links (bookmarks, registration links already sent) keep working.
  async redirects() {
    return ["admin", "dashboard", "sports", "athletes", "officials", "submissions", "applications", "change-password", "login", "livescore", "results", "me", "team", "live", "register"].flatMap((p) => [
      { source: `/${p}`, destination: `/backend/${p}`, permanent: false },
      { source: `/${p}/:path*`, destination: `/backend/${p}/:path*`, permanent: false },
    ]);
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
