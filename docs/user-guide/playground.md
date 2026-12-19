---
description: 'Try Homora locally in the browser with simulated services, monitoring, host maps and agent proposals.'
---

# Homora Playground

Homora Playground is a standalone static version of the Homora web interface that runs entirely in
your browser. You can explore the dashboard, organize cards and pages, trigger simulated outages,
inspect a simulated Proxmox host map, and review scripted agent proposals without installing Docker,
configuring a database, or creating an account.

> **Status:** This repository builds and previews the static Playground locally. No hosted live URL
> is published or advertised here yet; maintainers can follow the
> [Playground publishing guide](../maintainers/playground-publishing.md) when deploying a static
> build.

## Run or preview locally

From the root of a repository checkout, use the Bun version pinned in `.bun-version`.

```bash
bun install --frozen-lockfile

# Interactive development server
bun run playground:dev

# Reproducible static build (outputs apps/playground/dist/)
bun run playground:build

# Preview the built static files locally at http://127.0.0.1:4175/
bun run playground:preview
```

### Preview under a subpath

Playground supports serving from a non-root path such as `/homora-demo/`:

```bash
PLAYGROUND_BASE=/homora-demo/ bun run playground:build
bun run playground:preview --base /homora-demo/
```

All internal navigation stays in memory and bundled brand icons resolve relative to `PLAYGROUND_BASE`,
so refreshing the page works on any simple static file server without rewrite rules.

## The six scenarios

Playground opens directly on **Home Starter** with no login screen or blocking modal. Use the
scenario selector in the Playground bar to switch between six isolated presets:

| Scenario                | Starting state                                                                                                                                 | Suggested visitor task                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Home Starter**        | Six everyday home services, one slowed down (`Immich`) with a resolved incident and a clock widget                                             | Open `Immich` details, reorganize cards or pages, or trigger a simulated failure and recovery      |
| **Media Server**        | Jellyfin, Jellyseerr, Sonarr, Radarr, Lidarr, Bazarr, Sabnzbd and qBittorrent with a Jellyfin widget                                           | Simulate an outage on `Jellyfin`, inspect the impact on `Jellyseerr`, and add a custom media card  |
| **Advanced Homelab**    | Two pages, simulated Proxmox hosts (`pve-atlas`, `pve-borealis`), Pi-hole and unavailable standby DNS widgets, and two pending agent proposals | Open the Host Map to inspect dependencies and review the scripted agent proposals under **Agents** |
| **Incident Simulation** | An active `Core DNS` outage with cascading impact, an active maintenance window and recent incident timeline                                   | Inspect the open incident, switch to `Monitoring` or trigger recovery on `Core DNS`                |
| **Monitoring**          | Multi-protocol checks (HTTP, TCP, DNS, TLS, keyword, JSON), probes, heartbeats, an intentionally unmeasured service and a 7-day history        | Inspect latency charts, probes and heartbeats, then trigger a slowdown vs failure                  |
| **Empty Dashboard**     | Zero services, zero incidents and honest empty states across the dashboard                                                                     | Create your first service and verify it starts in `Not measured` with zero fabricated history      |

Each scenario keeps its own browser-local edits independently. Switching scenarios never overwrites
edits made in another scenario.

## Privacy, persistence and shared devices

- **Browser-only simulation:** Every request is handled in memory inside the browser. Playground
  never probes real network hosts, never sends DNS or HTTP requests to entered URLs, never loads
  external favicons or release feeds, and never transmits telemetry.
- **Use fictitious data only:** Enter example names and reserved addresses (such as `*.example` or
  `192.0.2.x`). Never enter real passwords, API tokens, or private infrastructure addresses.
- **Local browser persistence:** Edits and the active scenario are saved under the isolated
  `homora-playground:v1:` namespace in your browser storage so returning visitors can pick up where
  they left off without touching keys from a real Homora installation. If browser storage is
  unavailable or full, Playground switches to an in-memory session and shows a notice.
- **Resetting on shared devices:** Use **Reset** in the Playground bar to either **Reset current
  scenario** back to its clean preset or **Clear all Playground data** to wipe every Playground
  record in the browser.
- **Canonical link sharing:** **Copy link** copies the clean Playground URL without query
  parameters, hashes, or your local edits. Anyone opening that link starts on a fresh **Home
  Starter**.

## What is simulated vs disabled

Playground reuses the real Homora frontend and contracts, with clear boundaries around features that
require a real self-hosted backend:

- **Simulated locally:** Service, group, page and widget CRUD; drag-and-drop ordering; theme, accent
  and bundled backgrounds; simulated service failures, slowdowns, recoveries and clock controls;
  Proxmox/Pi-hole/Jellyfin/Uptime Kuma/AdGuard Home widget fixtures (including empty and unavailable
  states); Host Map links and dependencies; scripted agent proposal approval and rejection with
  conflict detection; optional skippable and restartable guided tour.
- **Disabled in Playground:** Real authentication and sessions, real network probes and external
  integrations, credential forms, real MCP tokens and agent creation, Docker discovery, live alert
  delivery (SMTP/Telegram/Discord/ntfy/webhooks), phone and watch pairing, custom CSS, background
  image uploads, and configuration export or import.

## Moving to a real Homora installation

Playground edits stay inside your browser and cannot be exported or transferred into a self-hosted
Homora instance. When you are ready to run Homora on your own machine with real monitoring, SQLite
persistence, encrypted credentials and MCP agents, follow [Getting started](getting-started.md).
