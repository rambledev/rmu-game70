# Production image (build/deploy only — Coolify or CI builds this; not used for local dev).
# Runtime env required: DATABASE_URL, SESSION_SECRET, PII_ENCRYPTION_KEY, PII_HASH_KEY, APP_URL
# (+ GOOGLE_* if Google login is used). Never set QUICK_LOGIN in production.
# Mount a persistent volume at /app/data (uploaded photos and documents).

FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# prisma.config.ts needs DATABASE_URL to load; generate does not connect.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate && npm run build

# Prisma CLI kept apart from the traced app so migrations can run at start-up.
FROM node:22-alpine AS migrator
WORKDIR /migrate
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm init -y >/dev/null && npm install --omit=dev --no-audit --no-fund prisma@7.10.1 dotenv@18

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    UPLOAD_DIR=/app/data/uploads
RUN apk add --no-cache libc6-compat \
 && addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs \
 && mkdir -p /app/data/uploads && chown -R nextjs:nodejs /app/data
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=migrator --chown=nextjs:nodejs /migrate /migrate
USER nextjs
VOLUME ["/app/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["sh", "-c", "cd /migrate && npx --no-install prisma migrate deploy && cd /app && exec node server.js"]
