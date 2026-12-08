# UniDocs images for the VM demo (deploy/compose.yaml; see docs/deployment.md). Build context: repository root.
# Targets: build (full workspace, used for migrations, seed and the simulator), api, web.

# ---------- build: install everything, generate Prisma client, build API and web ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/platonus-sim/package.json apps/platonus-sim/
# Install scripts are skipped; the only one we need (prisma generate) runs explicitly below.
RUN npm ci --ignore-scripts
COPY apps ./apps
# prisma.config.ts requires DATABASE_URL to be set; `generate` never connects, so a placeholder is enough.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run prisma:generate -w apps/api \
 && npm run build -w apps/api \
 && npm run build -w apps/web
USER node

# ---------- api: production dependencies + compiled API only ----------
FROM node:22-alpine AS api
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/platonus-sim/package.json apps/platonus-sim/
RUN npm ci --omit=dev --ignore-scripts -w apps/api && npm cache clean --force
COPY --from=build /app/apps/api/dist ./apps/api/dist
# Generated PDFs live here; compose mounts a named volume on it.
RUN install -d -o node -g node /app/apps/api/storage
WORKDIR /app/apps/api
ENV API_PORT=3000 \
    STORAGE_DIR=/app/apps/api/storage
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "dist/main.js"]

# ---------- web: Caddy serves the React build and proxies /api ----------
FROM caddy:2-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
