# Base images are pinned by digest so builds are repeatable. Dependabot proposes updates.
FROM oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d AS base
WORKDIR /app

# Dependencies are installed in their own stage so the layer survives source edits.
# Only the lockfile and the workspace manifests are copied here: changing application
# code does not invalidate the install, which is the most expensive step of the build.
FROM base AS manifests
COPY package.json bun.lock bunfig.toml ./
COPY clients/mobile/package.json ./clients/mobile/package.json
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
# Keep Bun's download cache outside the image layers.
FROM manifests AS deps
RUN --mount=type=cache,id=homora-bun-cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --filter '*' --filter '!homora-mobile'

FROM deps AS build
COPY . .
RUN bun run build && bun docker/precompress.mjs apps/frontend/dist

# Runtime workspaces declare their required dependencies directly. Skip optional peers
# from the full workspace so the API image does not ship browser or build dependencies.
FROM manifests AS prod
RUN --mount=type=cache,id=homora-bun-cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production --omit peer --filter @homora/backend
COPY --from=build /app/apps/backend/dist /app/apps/backend/dist
COPY --from=build /app/packages/checks/dist /app/packages/checks/dist
COPY --from=build /app/packages/contracts/dist /app/packages/contracts/dist
COPY --from=build /app/packages/db/dist /app/packages/db/dist
COPY --from=build /app/packages/device-contract/dist /app/packages/device-contract/dist
COPY --from=build /app/packages/i18n/dist /app/packages/i18n/dist
COPY --from=build /app/packages/icons/dist /app/packages/icons/dist
COPY --from=build /app/packages/integrations/dist /app/packages/integrations/dist
COPY --from=build /app/packages/shared/dist /app/packages/shared/dist
COPY --from=build /app/packages/utils/dist /app/packages/utils/dist
COPY --from=build /app/packages/widgets/dist /app/packages/widgets/dist
COPY --from=build /app/packages/utils/src/trusted-proxy.mjs /app/packages/utils/src/trusted-proxy.mjs
COPY packages/db/migrations/*.sql /app/packages/db/migrations/
COPY packages/db/migrations/meta/_journal.json /app/packages/db/migrations/meta/_journal.json
# The server is compiled ahead of time and run by the image's own Bun, which starts it faster and with
# less memory. Compiled here, on the target platform, because AOT cannot cross-compile. In place, so
# modules keep their paths on disk: without it, relative database paths and /app/.env stop resolving.
# The MCP server and the scripts still run from dist.
RUN bun build --compile --aot --no-compile-runtime --compile-in-place --target=bun \
    apps/backend/dist/server.js --outfile=apps/backend/dist/server.aot

FROM base AS backend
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
# PostHog project token of official builds. Error reports stay off until someone turns them on.
ARG HOMORA_POSTHOG_PROJECT=
ENV NODE_ENV=production HOMORA_BIND_HOST=0.0.0.0 HOMORA_DATABASE_PATH=/app/data/homora.sqlite HOMORA_BUILD_COMMIT=${HOMORA_BUILD_COMMIT} HOMORA_RELEASE_TAG=${HOMORA_RELEASE_TAG} HOMORA_BUILD_POSTHOG_PROJECT=${HOMORA_POSTHOG_PROJECT}
# Kept under apps/backend so `root` in config.ts (three levels above dist) is still /app.
COPY --from=prod --chown=bun:bun /app /app
# The commands the guides run inside the container: backup and local recovery. They use Bun’s Node API compatibility.
COPY --chown=bun:bun scripts/backup.mjs scripts/restore-rehearsal.mjs scripts/auth-reset.mjs scripts/css-reset.mjs /app/scripts/
# `ping` backs the optional ICMP check; the monitor runs it as the unprivileged `bun` user, so the
# binary needs CAP_NET_RAW wherever `ping_group_range` leaves that user out. Permitted only (`+p`),
# which ping raises itself: with `+ep`, a container that drops the capability could not even start it.
RUN apt-get update \
    && apt-get install -y --no-install-recommends iputils-ping libcap2-bin \
    && setcap cap_net_raw+p /usr/bin/ping \
    && apt-get purge -y --auto-remove libcap2-bin \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/data && chown bun:bun /app/data
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["bun", "--aot-program-file", "apps/backend/dist/server.aot"]

# Runtime tree of the optional remote agent: compiled code and the workspace packages it runs
# (@homora/checks, @homora/shared), so its checks are the backend's own code (ADR 0045).
FROM manifests AS agent-prod
RUN --mount=type=cache,id=homora-bun-cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production --omit peer --filter @homora/agent
COPY --from=build /app/apps/agent/dist /app/apps/agent/dist
COPY --from=build /app/packages/checks/dist /app/packages/checks/dist
COPY --from=build /app/packages/device-contract/dist /app/packages/device-contract/dist
COPY --from=build /app/packages/icons/dist /app/packages/icons/dist
COPY --from=build /app/packages/shared/dist /app/packages/shared/dist
COPY --from=build /app/packages/utils/dist /app/packages/utils/dist

# Optional remote agent: Docker inventory and state, and checks defined on its host. Supply a
# token file and HTTPS origin at runtime; the Docker socket only when Docker is used.
FROM oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d AS discovery-agent
WORKDIR /app
# `ping` backs the optional ICMP check, with the same capability as in the main image.
RUN apt-get update \
    && apt-get install -y --no-install-recommends iputils-ping libcap2-bin \
    && setcap cap_net_raw+p /usr/bin/ping \
    && apt-get purge -y --auto-remove libcap2-bin \
    && rm -rf /var/lib/apt/lists/*
COPY --from=agent-prod --chown=bun:bun /app /app
USER bun
# CI builds this image but does not run it: fail the build if a package it loads was not copied.
RUN cd apps/agent && bun -e "await import('@homora/checks')"
CMD ["bun", "apps/agent/dist/main.js"]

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
COPY --chown=bun:bun docker/start.mjs /app/docker/start.mjs
USER bun
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:8080/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["bun", "docker/start.mjs"]
