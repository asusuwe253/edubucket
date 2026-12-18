# ============================================================
# EduBucket — Dockerfile produksi (multi-stage, Bun + Node 20)
# Build : docker build -t edubucket -f deploy/Dockerfile .
# Run   : docker run -d -p 3000:3000 -v edubucket-storage:/app/storage
#         -v edubucket-data:/app/data --name edubucket edubucket
# ============================================================
FROM oven/bun:1.4.5 AS builder
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile
COPY . .
ENV BUILD_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1
RUN bun run build

FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
# Railway memberi variabel PORT secara otomatis; server.js membaca PORT & HOSTNAME.
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/scripts ./scripts
RUN mkdir -p storage data
VOLUME ["/app/storage", "/app/data"]
EXPOSE 3000
CMD ["node", "server.js"]
