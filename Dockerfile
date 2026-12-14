# Base images are pinned by digest so builds are repeatable. Dependabot proposes updates.
FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS base
WORKDIR /app
RUN corepack enable
# The images leave out the phone app, so the patches of its dependencies go unused here. Outside
# Docker an unused patch stays an error, which catches an update that drops one.
ENV pnpm_config_allow_unused_patches=true

# Dependencies are installed in their own stage so the layer survives source edits.
# Only the lockfile and the workspace manifests are copied here: changing application
# code does not invalidate the install, which is the most expensive step of the build.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# The install checks that every patch named by the workspace exists.
COPY patches ./patches
COPY apps/agent/package.json ./apps/agent/package.json
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/frontend/package.json ./apps/frontend/package.json
COPY apps/playground/package.json ./apps/playground/package.json
COPY packages/checks/package.json ./packages/checks/package.json
COPY packages/contracts/package.json ./packages/contracts/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/design-tokens/package.json ./packages/design-tokens/package.json
COPY packages/device-contract/package.json ./packages/device-contract/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/integrations/package.json ./packages/integrations/package.json
COPY packages/icons/package.json ./packages/icons/package.json
COPY packages/i18n/package.json ./packages/i18n/package.json
COPY packages/widgets/package.json ./packages/widgets/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/utils/package.json ./packages/utils/package.json
# The pnpm store is a cache mount: it persists between builds of this host without
# being copied into an image layer. `node_modules` still lives in the layer.
RUN --mount=type=cache,id=homora-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store

FROM deps AS build
COPY . .
RUN pnpm build && node docker/precompress.mjs apps/frontend/dist

# Self-contained production tree for the API: compiled code, runtime dependencies only and the
# workspace packages (@homora/db, @homora/shared) with their `dist` and migrations.
FROM build AS prod
RUN pnpm --filter @homora/backend deploy --prod --legacy /prod

FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS backend
LABEL org.opencontainers.image.title="Homora backend" \
      org.opencontainers.image.description="API, monitor and local MCP server for the Homora self-hosted dashboard" \
      org.opencontainers.image.source="https://github.com/JhonatanMedeiros/homora" \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
# Optional: `--build-arg HOMORA_BUILD_COMMIT=$(git rev-parse HEAD)` for builds outside Coolify. Coolify
# does not pass it, so the backend falls back to the SOURCE_COMMIT it injects at runtime. The commit is
# reported in the startup log and by /api/health.
ARG HOMORA_BUILD_COMMIT=
ARG HOMORA_RELEASE_TAG=
ENV NODE_ENV=production HOMORA_BIND_HOST=0.0.0.0 HOMORA_DATABASE_PATH=/app/data/homora.sqlite HOMORA_BUILD_COMMIT=${HOMORA_BUILD_COMMIT} HOMORA_RELEASE_TAG=${HOMORA_RELEASE_TAG}
# Kept under apps/backend so `root` in config.ts (three levels above dist) is still /app.
COPY --from=prod --chown=node:node /prod /app/apps/backend
# The commands the guides run inside the container: backup and local recovery. They use Node alone.
COPY --chown=node:node scripts/backup.mjs scripts/auth-reset.mjs scripts/css-reset.mjs /app/scripts/
# `ping` backs the optional ICMP check; the monitor runs it as the unprivileged `node` user.
RUN apt-get update \
    && apt-get install -y --no-install-recommends iputils-ping \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "apps/backend/dist/server.js"]

# Runtime tree of the optional remote agent: compiled code and the workspace packages it runs
# (@homora/checks, @homora/shared), so its checks are the backend's own code (ADR 0045).
FROM build AS agent-prod
RUN pnpm --filter @homora/agent deploy --prod --legacy /agent

# Optional remote agent: Docker inventory and state, and checks defined on its host. Supply a
# token file and HTTPS origin at runtime; the Docker socket only when Docker is used.
FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS discovery-agent
WORKDIR /app
# `ping` backs the optional ICMP check, as in the main image.
RUN apt-get update \
    && apt-get install -y --no-install-recommends iputils-ping \
    && rm -rf /var/lib/apt/lists/*
COPY --from=agent-prod --chown=node:node /agent /app
USER node
CMD ["node", "dist/main.js"]

FROM nginx:1.31-alpine@sha256:7fc0fb4af7bf006aeb31aea88069976060f8f0a0a86b667126742cc17f4e31ae AS frontend
LABEL org.opencontainers.image.title="Homora frontend" \
      org.opencontainers.image.description="Web interface for the Homora self-hosted dashboard" \
      org.opencontainers.image.source="https://github.com/JhonatanMedeiros/homora" \
      org.opencontainers.image.licenses="MIT"
# nginx renders templates/*.template into conf.d at start, filling HOMORA_TRUSTED_PROXY.
ENV HOMORA_TRUSTED_PROXY=127.0.0.1
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
# The MIT license, third-party notices and the SIL OFL texts for the bundled fonts.
COPY --from=build /app/LICENSE /app/THIRD_PARTY_NOTICES.md /usr/share/doc/homora/
COPY --from=build /app/licenses /usr/share/doc/homora/licenses
COPY --from=build /app/apps/frontend/node_modules/@fontsource-variable/geist/LICENSE /usr/share/doc/homora/fonts/geist-OFL.txt
COPY --from=build /app/apps/frontend/node_modules/@fontsource-variable/geist-mono/LICENSE /usr/share/doc/homora/fonts/geist-mono-OFL.txt
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1/"]

# Single-container distribution: the backend stays on loopback behind unprivileged nginx.
FROM backend AS homora
LABEL org.opencontainers.image.title="Homora" \
      org.opencontainers.image.description="Self-hosted dashboard and API"
USER root
RUN apt-get update && apt-get install -y --no-install-recommends nginx libnginx-mod-http-brotli-static \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
COPY --from=frontend /usr/share/doc/homora /usr/share/doc/homora
COPY --chown=node:node docker/start.mjs /app/docker/start.mjs
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8080/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "docker/start.mjs"]
