# 0070: Ahead-of-time compiled backend in the container images

Status: accepted (2026-12-20)

## Context

Bun 1.5 can compile a program to machine code at build time. The feature is experimental. In the container image, on linux/x64, it took the API from about 660 ms to 200 ms until healthy and from 169 MB to 92 MB of resident memory.

## Decision

- The `backend` and `homora` images compile the server with `bun build --compile --aot --no-compile-runtime --compile-in-place` and run it with the image's Bun.
- `--compile-in-place` is required: without it modules move to a virtual folder, a relative `HOMORA_DATABASE_PATH` stops the server from starting and `/app/.env` is ignored.
- `dist` and the production `node_modules` stay in the image. The MCP server, the scripts and the discovery agent run as before. Source installations are unchanged.

Alternatives: a standalone executable without ahead-of-time compilation cannot load `sharp` without a build plugin that rewrites it and an architecture-specific `LD_LIBRARY_PATH`. It started in about 245 ms, used 134 MB and added about 200 MB to the image.

## Consequences

- The image grows by about 50 MB.
- The server depends on an experimental Bun feature, so a Bun upgrade needs the end-to-end tests and a check of relative paths and `.env`.
- Bun's release notes report lower throughput than the JIT once warm. It was not measured here.
- To go back, run `apps/backend/dist/server.js` again in the `Dockerfile` and `docker/start.mjs` and remove the compile step.
