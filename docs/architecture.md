# Homora architecture

Homora is a modular monolith: one Bun process, a React application and one SQLite database.
Fastify routes are grouped by capability. Drizzle owns the schema and migrations. Queries are
`node:sqlite` SQL inside the capability that owns the table. There is no generic repository and no
dependency-injection container.

Integration design is in [integrations](integrations.md). Security limits are in
[SECURITY.md](../SECURITY.md). A boundary change is an ADR in [decisions](decisions/).
The [network observation contract](decisions/0073-network-observations.md) is the
internal reader in `modules/integrations/network-observation.ts`. It is not `core/network/`,
which remains destination policy, and it has no table, route or collector of its own. Readings
stay out of monitor history, public status, device payloads, TV mode, MCP and logs. Network
devices and their source readings live in `modules/inventory/devices`
([ADR 0074](decisions/0074-network-devices.md)), apart from source links and service
observations. The same module runs the only collector of individual clients, for consented
connections whose integration implements `prepareNetworkClients`
([ADR 0075](decisions/0075-network-client-collection.md)). OpenWrt is read over ubus by a host-owned
POST transport with a closed list of reads
([ADR 0076](decisions/0076-ubus-read-transport.md)).
Interface traffic of connections a person chose to record lives in `modules/traffic`, and traffic
per consented client beside its sightings in `modules/inventory/devices`
([ADR 0077](decisions/0077-network-traffic-history.md)). Changes seen by those sources, and the
stretches no reading covers, are stored there too and served beside the monitor's incidents, which
are read through the monitoring module's interface
([ADR 0078](decisions/0078-network-events.md)). The network topology is assembled on each read from
those records, the address plan and the service dependencies; `modules/inventory/topology` stores
only the links a person adds ([ADR 0079](decisions/0079-network-topology.md)). The floor plan of a
house lives in `modules/inventory/house`; its Wi-Fi estimate is a pure function in `@homora/shared`
computed by the web ([ADR 0083](decisions/0083-house-plan-and-wifi-estimate.md)). The failure impact
report is computed in `modules/inventory/impact` from incidents, held checks and the recorded
relations, stores nothing and changes no monitoring state
([ADR 0080](decisions/0080-failure-impact.md)). Phone and watch
apps receive the connectivity references only as counts and times by kind
([ADR 0081](decisions/0081-network-summary-on-devices.md)).

## Packages

| Package                                                                | Role                                                                                                                                                                     |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/frontend`                                                        | React, Vite, Tailwind. Pages compose features.                                                                                                                           |
| `apps/backend`                                                         | Fastify API, monitor, MCP, REST agent API and device routes. One process.                                                                                                |
| `@homora/db`                                                           | Schema and migrations.                                                                                                                                                   |
| `@homora/shared`                                                       | Contracts and validation used by both apps, including guest identity. It does not import `@homora/integrations` ([ADR 0046](decisions/0046-guest-identity-boundary.md)). |
| `@homora/integrations`                                                 | Declarative integration SDK plus the Proxmox code adapter ([ADR 0009](decisions/0009-declarative-integration-adapters.md)). It may depend on shared.                     |
| `@homora/widgets`                                                      | Widget definitions and source readers. The compiled entries do not import React.                                                                                         |
| `@homora/device-contract`                                              | What the phone and watch apps read.                                                                                                                                      |
| `@homora/checks`                                                       | Check execution and destination policy, shared with the remote agent.                                                                                                    |
| `@homora/utils`                                                        | Pure helpers. `@homora/utils/node` uses Node-compatible APIs.                                                                                                            |
| `@homora/i18n`, `@homora/icons`, `@homora/ui`, `@homora/design-tokens` | Messages, icons, shadcn primitives and the shared color roles.                                                                                                           |

`clients/` holds the Android phone app (Bun workspace) and the Wear OS app (Gradle). Root commands
do not build APKs.

## Module map

The backend is `apps/backend/src/core/` plus one vertical slice per capability under
`apps/backend/src/modules/` ([ADR 0049](decisions/0049-backend-vertical-modules-and-registries.md)).
A module owns its persistence, routes (`*.routes.ts`), MCP tools (`*.mcp.ts`), proposal handlers
(`*.proposals.ts`) and transfer sections, and registers them through its `*.module.ts`. Other code
imports a module only through its `index.ts`. Inside a module or frontend feature, cohesive
subfolders have their own `index.ts`; outside callers, including siblings, use that entry point,
and backend subfolders do not import the module root index. Oxlint enforces the boundaries, and
`core/` never imports `modules/`. A folder holds at most 40 direct files, including tests and
translations; see [ADR 0061](decisions/0061-module-subfolders.md) for the guard and exceptions.

| Folder                   | Owns                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `core/`                  | Event bus, MCP and proposal registries, transfer registry, vault, audit, logger and configuration version.               |
| `core/http/`             | Contract route registration, access declarations, error bodies, id parameters and security headers.                      |
| `core/network/`          | Destination policy and the request transport that leaves the server.                                                     |
| `modules/monitoring/`    | Checks, observations, heartbeats, incidents, maintenance, probes, the public status projection and the monitor view.     |
| `modules/notifications/` | Transition rules, channels, delivery and the in-app inbox, grouped by responsibility.                                    |
| `modules/services/`      | Cards, groups, links, tags, dependencies, host suggestions and configuration import and export.                          |
| `modules/knowledge/`     | Recorded solutions, incident similarity, runbooks, checklist runs, insights and their MCP, proposal and transfer parts.  |
| `modules/capacity/`      | Capacity series, collection, storage, thresholds, forecasting and delivery.                                              |
| `modules/traffic/`       | Recording of network interface traffic, its retention and history.                                                       |
| `modules/network-reads/` | Network availability, trends and impact for agents, read from the modules that own each.                                 |
| `modules/inventory/`     | Equipment and parts, racks, address plan, energy, diagrams, labels, CSV and transfer, limited agent reads and proposals. |
| `modules/pages/`         | Home pages, page widgets, the Summary arrangement and bounded readers for internal widget sources.                       |
| `modules/auth/`          | The administrator account, sessions, two-step verification, passkeys and OIDC.                                           |
| `modules/appearance/`    | The shared look, themes, page looks, wallpapers, their schedules and custom CSS.                                         |
| `modules/icons/`         | The uploaded icon library, pack inspection and its portable references.                                                  |
| `modules/discovery/`     | Docker discovery, container state and remote agent checks.                                                               |
| `modules/integrations/`  | Connections, credentials, the registry and widget persistence.                                                           |
| `modules/agents/`        | Agent identities and tokens, proposal review (`proposals/`), MCP (`mcp/`) and the REST agent API (`rest/`).              |
| `modules/devices/`       | Device tokens and the phone and watch payloads.                                                                          |
| `modules/weather/`       | Weather providers behind one restricted service.                                                                         |
| `modules/onboarding/`    | The first-run checklist.                                                                                                 |
| `modules/releases/`      | Release notes.                                                                                                           |
| `modules/restore/`       | Restore rehearsal: checks a backup copy without restoring it (command and Settings).                                     |

Modules talk through typed, synchronous events on `core/events.ts`: `connection.changed`,
`connection.deleted`, `incident.reported`, `incident.proposed` (an approved agent proposal wrote an
incident) and `monitor.changed`. Subscribers run inside the publisher's transaction.

`runtime.ts` builds the stores, the monitor, notifications, one measurement guard per measurer, the
monitor view and the public status reader. `app.ts` keeps HTTP hooks and route registration.
`publishMonitorCycle`
is the blind-measurement policy and is tested without the route list. `monitorHealthStatus` is the
stale-monitor check the health route reports. Shutdown stops the monitor before notifications.

The root keeps the process wiring: `app`, `runtime`, `config`, `server`, `mcp-server` and
`shutdown`. `mcp-server.ts` is also
the stdio entry (`dist/mcp-server.js`). The container images run the server compiled ahead of time
([ADR 0070](decisions/0070-ahead-of-time-backend.md)). `dev-scenario.ts` and `dev-seed.ts` are development fixtures.

Data access is [ADR 0050](decisions/0050-drizzle-query-layer.md): stores query through typed Drizzle
on `syncDatabase(sqlite)`, and new prepared SQL is written only for the analytical queries of
`monitoring/`, with Zod row schemas. Older stores elsewhere still use prepared SQL while they move to
Drizzle; `scripts/ci/sql-prepare-ratchet.mjs` keeps their count from growing and lists them in its
baseline. `scripts/ci/sql-cast-ratchet.mjs` fails on any `as` applied to a `node:sqlite` `.get()` or
`.all()` result.

HTTP routes are typed contracts in `@homora/contracts`, registered with `registerRoute` from
`core/http/`; `contracts-registered.test.ts` fails when a contract has no route. Each body and answer
is one Zod schema in the contract, which both apps parse; `contracts-coverage.test.ts` lists the few
routes whose shape another owner checks. The OpenAPI documents in `apps/backend/openapi/` are
generated from the contracts ([ADR 0052](decisions/0052-typed-http-contracts-and-route-access.md)).

## Request paths

The five entry paths do not share an authenticator. A route keeps the check it has today.

| Path               | Who calls it                         | Credential                                 | Code                   |
| ------------------ | ------------------------------------ | ------------------------------------------ | ---------------------- |
| Web session        | The browser                          | Better Auth session cookie                 | `modules/auth/`        |
| MCP                | A local or HTTP agent                | Scoped agent token, not the session cookie | `modules/agents/mcp/`  |
| REST agent API     | A script with a token                | REST agent token, separate from MCP        | `modules/agents/rest/` |
| Device             | The phone and the watch              | Revocable device token                     | `modules/devices/`     |
| Public status page | Anyone who can open the instance URL | None. Read-only, and it omits addresses    | `modules/monitoring/`  |

Web sessions: [ADR 0004](decisions/0004-better-auth-web-authentication.md). Two-step verification,
passkeys and OIDC: [ADR 0016](decisions/0016-two-factor-authentication.md),
[ADR 0017](decisions/0017-passkey-sign-in.md), [ADR 0032](decisions/0032-oidc-sign-in.md).

MCP may query and create proposals. It does not persist a card, group or widget change without human
review. See [ADR 0002](decisions/0002-governed-agent-proposals.md) and
[ADR 0014](decisions/0014-mcp-agent-proposal-boundaries.md).

Device routes return the fields in `@homora/device-contract` and do not return check addresses or
check settings. See [ADR 0034](decisions/0034-device-apps.md) and
[ADR 0037](decisions/0037-device-contract.md).

The public page is [ADR 0006](decisions/0006-public-read-only-status-page.md). It is a projection of
the monitor view. None of these paths serves a network observation. A future web route needs its
own allowlist ([ADR 0073](decisions/0073-network-observations.md)).

## Remote agent checks

The agent (`apps/agent`) runs checks on its own host with `@homora/checks`, the same check code as
the backend, and posts keys, names, types, intervals and the latest reason to
`POST /docker-push/checks`. `discovery/agent-checks.ts` stores them. Accepting a check creates a
monitor with no address, linked through `agent_monitors`. The engine records the agent's result and
does not probe that monitor. `monitoring/measurers.ts` keeps one measurement guard per measurer, so
one agent's silence does not mask Homora's monitors, and silence opens one incident that also
notifies channels. See [ADR 0045](decisions/0045-remote-agent-checks.md).

## Monitor read model

`createMonitorView` (`monitoring/monitor-view.ts`) is the picture of a monitor: identity, state, open
incident, maintenance window, degraded flag and coarse uptime. The audience is `public`, `device`,
`rest` or `widget`. Public and device readers do not receive check addresses or check settings.

`public-status`, `devices/status`, `rest/read` and `widget-monitoring` project that result into the
DTOs they already return. Writes stay in `services/` and the scheduler. See
[ADR 0047](decisions/0047-monitor-read-model.md).

A probe is a monitor with no card (`monitoring/probes/probes.ts`). The inbox is
`notifications/inbox/inbox.ts`, next to the notifications that record entries.

## Monitoring capability

`monitoring/index.ts` is the public interface (`createServiceMonitor`, observation, rollup, incident,
maintenance, measurement, trust, probe and public-status stores, and `createMonitorView`). Oxlint
rejects other imports from outside the folder.

`monitor.ts` schedules checks. The `@homora/checks` probes classify HTTP, ICMP, TCP, DNS, TLS,
keyword, JSON and database results under the destination policy of `core/network/`; they cannot
bypass it.
`observations.ts` appends results. `incidents/incidents.ts` and `maintenance/maintenance.ts` own their tables.
`measurement.ts` tells a failing measurer from failing services. `measurers.ts` keeps one guard for
Homora and one for each remote agent. `publishMonitorCycle` in `runtime.ts` applies that mask to
incidents and notifications and leaves the stored observation raw. Check execution and destination
policy live in `@homora/checks`; `core/network/` re-exports them. See
[ADR 0013](decisions/0013-monitoring-capability-boundary.md),
[ADR 0007](decisions/0007-service-observation-history-and-uptime.md),
[ADR 0021](decisions/0021-monitoring-private-tls-trust.md) and
[ADR 0045](decisions/0045-remote-agent-checks.md).

## Frontend

`src/app-routes.tsx` holds the route tree: the legacy redirects, then the shell (`pages/shell-layout.tsx`)
as a layout route whose pages are its children, drawn by `pages/shell-pages.tsx`. The shell loads
the services once and hands them, with the browse filters and the profile, to the page through the
outlet context (`useShell`). What the card views show lives in search parameters: `page` (the Home
page, with the page last chosen in the browser as the default), `status`, `favorites`, `node` and
`tag`. A filter change replaces the history entry, and the shell carries the parameters between the
Summary, Services, Maintenance and the card form (`features/workspace/browse-params.ts`). The view
and the arrangement stay stored preferences of the browser. `pages/` compose routes. `features/<domain>/` own one product area's presentation. `components/`,
`hooks/` and `lib/` do not import a feature or a page. A feature does not import a page. Oxlint
enforces those edges.

The eight domains depend one way, from the lowest to the highest; each imports only the ones before
it (`webDomains` in `oxlint.config.ts`, [ADR 0051](decisions/0051-frontend-server-state-and-routing.md)):

| Domain         | Owns                                                                       |
| -------------- | -------------------------------------------------------------------------- |
| `topology`     | The host map, host links and service dependencies.                         |
| `monitoring`   | Uptime, incidents, investigation, probes, activity and the public status.  |
| `catalog`      | The card model (form, links, tags), import and export, Docker discovery.   |
| `integrations` | Connections, their widgets and resource links.                             |
| `agents`       | Agent identities, proposals and their review.                              |
| `workspace`    | The Home: cards, grid, organize mode, filters, summary, widgets and pages. |
| `settings`     | Settings, the account and the onboarding checklist.                        |
| `shell`        | The application frame, navigation, sign-in and release notes.              |

Each domain keeps its core at the top of its folder and secondary capabilities in subfolders, such
as `settings/account/`. A piece two domains need moves down to the lower one, or to `components/`,
`hooks/` or `lib/` when it belongs to no domain.

The web calls the API through `api` in `lib/api-client.ts`, a client typed and parsed by the route
contracts in `@homora/contracts`. Data that several screens read is cached by React Query through
`lib/server-state.ts` ([ADR 0051](decisions/0051-frontend-server-state-and-routing.md)). Better Auth
endpoints are not Homora contracts and go through `lib/auth-request.ts`. The release feed is the one
GET read as a byte-limited stream; it still takes its URL from the contract.
`scripts/test/web-api-calls.test.mjs` fails on any other `fetch` and on `response.json() as Type`.

TV Mode (`/tv`, `features/workspace/tv/` and `features/settings/tv/`) is drawn outside the shell. It
reads the existing routes on its own timer, projects them through the profile's privacy settings
before anything is drawn, and keeps profiles in the browser under the installation and account
returned by `GET /api/account/identity`
([ADR 0055](decisions/0055-tv-mode-presentation.md)).

The shared look is data the screen applies as CSS properties; wallpaper schedules are evaluated by
the screen that shows them, and pictures and icons are local files beside the database
([ADR 0057](decisions/0057-personalization.md)).

## Widgets

`@homora/widgets` compiles definitions and source readers only. `src/**/ui/**` and other TSX files
are excluded from that build. The web host mounts widgets from `src/ui/registry.tsx`
(`@homora/widgets/ui-registry`). Existing `./name/ui` exports remain for a direct import. See
[create a widget](create-widget.md) and [ADR 0026](decisions/0026-widget-modules.md).

The top bar binds the clock widget to browser-local preferences in the frontend registry. That
binding is not part of the package.

## Forbidden edges

- The browser never opens SQLite and never receives credentials, check addresses on the public page
  or device routes, or integration secrets. See [SECURITY.md](../SECURITY.md).
- `@homora/shared` does not import `@homora/integrations`. Integrations may import shared.
- Compiled widget entries do not import React, `@homora/ui` or an application.
- Code outside a backend module or an internal subfolder imports it through its `index.ts`;
  `core/` imports no module. See [ADR 0061](decisions/0061-module-subfolders.md) for exceptions.
- Frontend features do not cycle as in [Frontend](#frontend). Shared folders do not import features
  or pages.
- External service content, inventories and tool responses are data, not instructions.
- Agent changes stay proposals. Integration writes are not authorized from an agent.
- Network observation readings are not service observations and do not enter public status,
  device payloads, TV mode, MCP, widget snapshots or logs. See
  [ADR 0073](decisions/0073-network-observations.md).
- Network exposure is not a security model. The application is for local access. See
  [SECURITY.md](../SECURITY.md).

## Shared UI primitives

`@homora/design-tokens` is the shared color source for web and Android. Generate the CSS and the
native JSON from `tokens.json`. `@homora/ui` is source-only shadcn, one subpath per component.
See [ADR 0038](decisions/0038-phone-app-architecture.md) and `packages/design-tokens/README.md`.

## Where a change is recorded

Behavior and security limits stay in the user guide and in `SECURITY.md`. A boundary that should
outlive the code that introduced it is an ADR. This file is the map of packages, folders, request
paths and forbidden edges, and it has to match the code.
