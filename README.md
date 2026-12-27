<div align="center">

# Homora

**A self-hosted home page for your homelab: organize your services, see what is up, and let AI agents help without handing them the keys.**

[Quick start](#quick-start) · [Features](#features) · [Screenshots](#a-closer-look) · [Use cases](#use-cases) · [Documentation](#documentation) · [Português (Brasil)](README.pt-BR.md)

![The Homora Home in the dark theme](docs/screenshots/dashboard-dark.png)

</div>

> **Status: early, local-first development.** Homora is useful today as a dashboard with monitoring, but it
> is not yet a hardened internet-facing product. This README separates what exists from what is planned;
> see [What is not available yet](#what-is-not-available-yet).
>
> The screenshots in this repository come from a demo installation with synthetic data
> ([how they are made](docs/screenshots/README.md)).

## Why Homora

Most homelabs end up with a dozen web interfaces on a dozen ports. Homora gives them one front door and
answers the question you actually have when something feels off: **what is down, since when, and why?**

- **Useful on its own.** No Proxmox, no cloud account and no AI agent required. Everything else is optional.
- **Monitoring built in.** Every card is checked on a schedule, with latency, uptime history, incidents,
  maintenance windows and alerts.
- **Agents propose, you decide.** Connect an AI agent over MCP with scoped, revocable tokens. It can suggest
  cards, groups and widgets, but nothing changes until you approve the exact proposal, and every step is audited.
- **Local-first and private.** SQLite on your disk, brand icons served locally, error reports off
  unless you [turn them on](docs/user-guide/accounts-and-security.md#error-reports), and credentials encrypted
  at rest.
- **Bring your setup with you.** Import supported configurations with a preview, and export to YAML or JSON.

## Quick start

Homora is published to GHCR as a single multi-architecture image (`linux/amd64` and `linux/arm64`), so you do not need
to clone or build the repository.

Save this `compose.yml` and run `docker compose up -d`:

```yaml
services:
  backend:
    image: ghcr.io/jhonatanmedeiros/homora:latest
    ports:
      - '127.0.0.1:8080:8080'
    volumes:
      - homora-data:/app/data
    restart: unless-stopped

volumes:
  homora-data:
```

Or run it directly with `docker run`:

```bash
docker run -d --name homora --restart unless-stopped \
  -p 127.0.0.1:8080:8080 -v homora-data:/app/data \
  ghcr.io/jhonatanmedeiros/homora:latest
```

Open <http://localhost:8080>, create the administrator account, then press **Add your first service**. Your data lives
in the `homora-data` Docker volume, and the port is bound to `127.0.0.1` by default. Pin a release tag such as
`ghcr.io/jhonatanmedeiros/homora:<version>` when you want reproducible upgrades, or build from source with `git clone`
and `docker compose up -d --build` (see [Deployment and upgrades](docs/user-guide/deployment.md)).

> **Do not expose Homora to a network you do not control.** Until the first account exists, anyone who can
> reach the port can create it, so do the first setup from the machine itself. Read
> [Deployment and upgrades](docs/user-guide/deployment.md) before putting a reverse proxy in front of it.

New here? Follow [Getting started](docs/user-guide/getting-started.md), a ten-minute tour, or build
and preview the browser-only [Homora Playground](docs/user-guide/playground.md) locally with six
simulated scenarios (`bun run playground:build && bun run playground:preview`).

## Features

### See and get around

- **A Home that answers "is everything fine?"** with what needs attention, likely causes, uptime, latency, upcoming
  maintenance and your pinned services one click away. **Services** and **Maintenance** sit beside it.
- **One navigation everywhere:** an icon rail on larger screens and a bottom bar on phones.

### Organize

- **Groups, pages and cards** with drag-and-drop ordering, 1 to 6 columns per group, tabs for pages (keys `1` to `9`)
  and tags to filter.
- **Short addresses:** optionally give a service a unique alias such as `/go/plex` (sign-in required; changing or reusing
  an alias affects old bookmarks).
- **Three layouts:** compact tiles, a dense list, or detailed cards with descriptions and uptime bars. Group, Host and Map views.
- **Icons your way:** an emoji, a built-in icon, one of **164 bundled brand logos** (`brand:plex`, served locally) or an
  image URL, with the matching logo suggested from the name.
- **Command palette** (`Ctrl K` or `/`) to jump to any card, filter with `status:down` or `group:Media`, and reach any
  settings page.
- **TV Mode:** a full-screen rotation for wall tablets and monitors, with local profiles, incident alerts,
  schedules and presentation privacy ([guide](docs/user-guide/tv-mode.md); trusted devices only, it uses your session).
- **Personal look:** a Theme Studio with live preview, local themes, a look per page, scheduled wallpapers, your own
  icons, status grid and table layouts, and custom CSS (with a safe mode). Light and dark themes, English and
  Portuguese (Brazil).

### Monitor

- **Seven check types:** HTTP(S), ping, TCP, DNS, TLS certificate expiry, keyword in the page and a value in a JSON response.
- **Honest status.** Online, Offline, Degraded, Maintenance or Waiting, with latency and the reason a check failed.
- **History that answers questions:** uptime over 24 hours to 90 days, latency charts (p50 and p95), a heatmap, incident
  log, mean time to recover and a 99.9% availability target.
- **Alerts without noise:** thresholds before an incident opens, and Telegram, ntfy, Discord or webhook notifications.
- **Maintenance windows** that pause checks and keep planned work out of your statistics.
- **Public status page** (off by default): a minimal read-only `/status` that never exposes URLs or internals.

### Understand your network

- **Network area:** devices, Wi-Fi by access point, interface traffic, internet checks and a timeline of changes, read
  from TP-Link Omada, OpenWrt, MikroTik, UniFi Network or OPNsense. What each one reports varies.
- **Topology, failure impact and a house plan:** how things connect, what a failure may take with it and why, and an
  estimate of Wi-Fi signal per room. All of it can be filled in by hand, without any integration.
- **Read-only and private:** individual devices are collected only after you turn it on for a connection. See
  [the guide](docs/user-guide/inventory.md#network-devices).

### Keep track of the hardware

- **Physical inventory:** equipment, installed parts and maintenance history, locations and racks, a manual IPv4 and
  IPv6 address plan, energy estimates, diagrams, QR labels and CSV import. It needs no integration. See the
  [inventory guide](docs/user-guide/inventory.md).

### Connect

- **Read-only integrations** ([20 of them](#supported-integrations)) shown as **widgets inside cards and on pages**. A
  failing connection never affects other cards.
- **Widgets that need no connection:** clock, calendar, countdown, notes, weather, RSS and monitoring summaries. See the
  [widget gallery](docs/user-guide/widget-gallery.md).
- **Service-to-host map:** link a card to the VM or container it runs on, record dependencies, and see what may be
  affected when a host goes down. Homora never writes to Proxmox.
- **Docker discovery:** suggests cards from container labels, locally or from remote hosts. Nothing is added without
  your review.
- **Docker container state:** an opt-in, read-only widget shows unhealthy, restarting and dead containers, locally or
  from remote hosts.

### Delegate to AI agents, safely

- **MCP server** over local stdio or stateless Streamable HTTP, for Claude Code, Codex, Claude Desktop, Cursor and VS
  Code.
- **Scoped, revocable tokens.** Grant only what an agent needs; existing tokens never gain new scopes automatically.
- **Proposals, not actions.** You see the exact diff, approve or reject it, and it expires if ignored. Agents never see
  credentials and cannot write to external infrastructure.
- **Complete audit trail** in the Activity page.

All scopes and tools are in the [agent capability inventory](docs/agent-capabilities.md).

### Own your data

- **Import** from Homora, Homepage (`services.yaml`, `bookmarks.yaml`) and Dashy (`conf.yml`) with a preview that
  writes nothing until you confirm. **Export** to YAML or JSON.
- **Backup and restore** scripts, transactional SQLite migrations, and multi-arch images (`linux/amd64`, `linux/arm64`).
- **Sign-in options:** password, optional two-step verification (TOTP with recovery codes), passkeys and an optional OpenID Connect provider.

## A closer look

<table>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/dashboard-cards.png"><img src="docs/screenshots/dashboard-cards.png" alt="Cards layout with descriptions and 24-hour uptime bars"></a>
      <br><b>Cards layout.</b> Descriptions, 24-hour uptime bars and latency at a glance.
    </td>
    <td width="50%">
      <a href="docs/screenshots/dashboard-light.png"><img src="docs/screenshots/dashboard-light.png" alt="Dashboard in the light theme"></a>
      <br><b>Light theme.</b> A complete light theme, not an afterthought.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/command-palette.png"><img src="docs/screenshots/command-palette.png" alt="Command palette filtering services that are down"></a>
      <br><b>Command palette.</b> Search, filters such as <code>status:down</code>, and quick navigation.
    </td>
    <td width="50%">
      <a href="docs/screenshots/service-detail.png"><img src="docs/screenshots/service-detail.png" alt="Service detail with uptime, latency chart and incident markers"></a>
      <br><b>Service detail.</b> Uptime per period, latency percentiles, incidents and failure reasons.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/service-form-monitoring.png"><img src="docs/screenshots/service-form-monitoring.png" alt="Service form on the Monitoring tab showing seven check methods"></a>
      <br><b>Check methods.</b> HTTP(S), ping, TCP, DNS, TLS, keyword and JSON.
    </td>
    <td width="50%">
      <a href="docs/screenshots/agents.png"><img src="docs/screenshots/agents.png" alt="Agents page with a pending proposal to review"></a>
      <br><b>Agent proposals.</b> Review the exact change before anything is applied.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/public-status.png"><img src="docs/screenshots/public-status.png" alt="Public read-only status page with 90-day uptime bars"></a>
      <br><b>Public status page.</b> Optional, read-only, and limited to what you mark as public.
    </td>
    <td width="50%">
      <a href="docs/screenshots/integrations.png"><img src="docs/screenshots/integrations.png" alt="Integrations page with a Proxmox connection and Docker discovery"></a>
      <br><b>Integrations.</b> Connections, card widgets and Docker discovery in one place.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/host-view.png"><img src="docs/screenshots/host-view.png" alt="Host view grouping services under Proxmox guests"></a>
      <br><b>Host view.</b> Services grouped by the guest they run on, with impact from failing dependencies.
    </td>
    <td width="50%">
      <a href="docs/screenshots/host-map.png"><img src="docs/screenshots/host-map.png" alt="Service map of nodes, guests and services"></a>
      <br><b>Service map.</b> See what runs where, and what a stopped guest takes with it.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/organize-mode.png"><img src="docs/screenshots/organize-mode.png" alt="Organize mode with Add service, a row menu to edit, remove or move, and drag handles"></a>
      <br><b>Organize mode.</b> Add, edit, remove, reorder or move services, all on Services.
    </td>
    <td width="50%">
      <a href="docs/screenshots/settings-appearance.png"><img src="docs/screenshots/settings-appearance.png" alt="Appearance settings with accent colors and page backgrounds"></a>
      <br><b>Make it yours.</b> Accent colors, backgrounds, translucency and custom CSS.
    </td>
  </tr>
</table>

**Integrations and widgets.** Live readouts from the tools you already run, plus clocks, notes, weather and monitoring
summaries. [Browse the widget gallery](docs/user-guide/widget-gallery.md).

<a href="docs/user-guide/widget-gallery.md"><img src="docs/screenshots/widgets-gallery-integrations.png" alt="Widgets for Pi-hole, Proxmox, Tailscale, Healthchecks and other integrations"></a>

Homora is responsive and works on a phone too:

<p align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="Homora dashboard on a phone" width="260">
</p>

## Use cases

Replace a wall of bookmarks, know when something breaks before your family does, keep a Proxmox cluster in view, add
what you already run in Docker, or let an AI assistant tidy your dashboard. Each has step-by-step instructions in
[Use cases](docs/user-guide/use-cases.md).

## Supported integrations

Proxmox VE · Jellyfin · Home Assistant · Uptime Kuma · AdGuard Home · Pi-hole · Speedtest Tracker · Portainer ·
NetBird · Tailscale · Cloudflare · Healthchecks · Coolify · TP-Link Omada · OpenWrt · Beszel · Frigate · MikroTik · UniFi Network · OPNsense

All are **read-only**. Proxmox VE, Uptime Kuma, Coolify, Cloudflare, Tailscale and TP-Link Omada are validated
against live installations; the others were validated with mocks and documented sample responses. Speedtest Tracker,
OpenWrt, MikroTik, UniFi Network and OPNsense also ran as real software in a virtual setup, without hardware. See the
[integration reference](docs/integrations.md#integration-status) for each one's status and
[how to write one](docs/adapters.md) for another service.

## Safe by design

- Credentials are **encrypted at rest** and never returned to the browser, MCP clients or logs.
- Network checks follow a **destination policy**: loopback and special ranges are always blocked, and private LAN
  addresses are monitored only when you allow them per service.
- `HttpOnly`, `SameSite=Strict` session cookies, origin-checked writes and rate-limited sign-in.
- Agents have **no infrastructure actions**, only reviewable proposals.
- The status page is closed by default and exposes only name, group, state and uptime.

Read the [security policy](SECURITY.md) and the [architecture and security model](docs/architecture.md).

## What is not available yet

Multi-user access, and a validated setup for exposing Homora beyond your own network (only an HTTPS
reverse proxy on a private network was validated, once). Of the integrations, only the six listed above are validated
against live installations; the rest still need real-world validation. The roadmap lives in [docs/strategy.md](docs/strategy.md) and [docs/evolution.md](docs/evolution.md).

## Documentation

Read it online at **[homora-dash.vercel.app](https://homora-dash.vercel.app)** (English, with Portuguese guides in the
language menu), or run it locally with `bun run docs:dev` ([details](docs/maintainers/documentation.md)).

**User guide**

| Guide                                                                             | What it covers                                                                  |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [Getting started](docs/user-guide/getting-started.md)                             | Install, first sign-in, your first card, and where everything lives.            |
| [Dashboard](docs/user-guide/dashboard.md)                                         | Navigation, Home, Services, Maintenance, search, shortcuts and service details. |
| [Tools](docs/user-guide/tools.md)                                                 | Local calculators and formatters. Nothing you type is sent or saved.            |
| [Services and monitoring](docs/user-guide/services-and-monitoring.md)             | Card fields, check types, thresholds, incidents, uptime, maintenance and hosts. |
| [Notifications and status page](docs/user-guide/notifications-and-status-page.md) | Telegram, ntfy, Discord, webhooks and the public status page.                   |
| [Integrations and widgets](docs/user-guide/integrations-and-widgets.md)           | Connections, card widgets, page widgets and the top bar.                        |
| [Docker discovery](docs/user-guide/docker-discovery.md)                           | Labels, remote agents and the restricted Docker proxy.                          |
| [AI agents and MCP](docs/user-guide/agents-and-mcp.md)                            | Tokens, scopes, proposals, review and client setup.                             |
| [Appearance and personalization](docs/user-guide/appearance.md)                   | Themes, accent colors, backgrounds, custom CSS and safe mode.                   |
| [Import, export and backup](docs/user-guide/import-export-backup.md)              | Importing, exporting, backing up and restoring.                                 |
| [Accounts and security](docs/user-guide/accounts-and-security.md)                 | Sessions, two-step verification, passkeys, OIDC and account recovery.           |
| [Deployment and upgrades](docs/user-guide/deployment.md)                          | Docker, HTTPS reverse proxy, environment variables and upgrades.                |
| [Logs and health checks](docs/user-guide/logs.md)                                 | JSON logs, `HOMORA_LOG_LEVEL`, what is never logged and `/api/health`.          |
| [Phone and watch apps](docs/user-guide/phone-and-watch.md)                        | Android and Wear OS status apps, built from `clients/`.                         |
| [Use cases](docs/user-guide/use-cases.md)                                         | Step-by-step recipes for common homelab goals.                                  |

**Reference and project**

- [Glossary](GLOSSARY.md) · [Product](docs/product.md) · [Architecture and security](docs/architecture.md) · [Engineering standards](docs/standards.md)
- [Integration reference](docs/integrations.md) · [Writing an integration](docs/adapters.md) · [Agent capability inventory](docs/agent-capabilities.md) · [Ten-minute agent demo](docs/agent-demo.md)
- [Product strategy](docs/strategy.md) · [Delivery plan](docs/plan.md) · [Evolution plan and progress](docs/evolution.md) · [Decision records](docs/decisions)
- [Guidance for AI agents](AGENTS.md) · [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md)

## Development

Install the Bun version pinned in [`.bun-version`](.bun-version). See the [setup and migration instructions](CONTRIBUTING.md#setup-and-validation) if you are switching an existing checkout from pnpm.

```bash
bun install --frozen-lockfile
bun run dev
```

Open <http://localhost:5173>. Vite forwards `/api` to the Fastify backend on port 3000. `bun run dev` uses the isolated
`data/homora-dev.sqlite` database and seeds example services on first creation; you still create an administrator
account on the first run.

The monorepo uses Bun and Turborepo. The frontend uses React, Vite, Tailwind CSS and shadcn/ui. The backend runs Fastify, TypeScript and Drizzle ORM with SQLite on Bun. Run `bun run check` and `bun run build` before sending changes; commits follow
Conventional Commits. See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/standards.md](docs/standards.md).

Routes: `/` is the Home summary, `/services` the cards, `/maintenance` the maintenance windows, `/account` the account,
`/login` sign-in, `/manage/{probes,integrations,agents,activity,settings}` the management sections, `/manage/services/new` and `/manage/services/:id/edit` the service forms, and `/services/:id` a service's detail
page. When hosting the frontend separately, return `index.html` for these routes.

## Contributing

Bug reports, ideas and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md); integrations
and widgets have their own [guide](docs/adapters.md), which applies equally to people and AI agents.

## License

[MIT](LICENSE). Third-party licenses are summarized in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
