# Homora architecture

Homora is a modular monolith: one Node process, a React application and one SQLite database.
Fastify routes are grouped by capability. Drizzle owns the schema and migrations. Queries are
`node:sqlite` SQL inside the capability that owns the table. There is no generic repository and no
dependency-injection container.

Integration design is in [integrations](integrations.md). Security limits are in
[SECURITY.md](../SECURITY.md). A boundary change is an ADR in [decisions](decisions/).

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
| `@homora/utils`                                                        | Pure helpers. `@homora/utils/node` is Node-only.                                                                                                                         |
| `@homora/i18n`, `@homora/icons`, `@homora/ui`, `@homora/design-tokens` | Messages, icons, shadcn primitives and the shared color roles.                                                                                                           |

`clients/` holds the Android phone app (pnpm workspace) and the Wear OS app (Gradle). Root commands
do not build APKs.

## Module map

Backend folders are capabilities. Production code outside a capability imports it through its
`index.ts`. Oxlint enforces that for `monitoring`, `transfer`, `discovery`, `network`, `auth`,
`appearance`, `services`, `pages` and `widget-monitoring`. Tests outside those folders may still
import a file of `monitoring`, `transfer` or `discovery` when they need to mock it. Files inside a
capability import their siblings, not their own `index.ts`.

| Folder               | Owns                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `monitoring/`        | Checks, observations, incidents, maintenance, probes, the public status projection and the monitor view. |
| `notifications/`     | Transition rules, channels, delivery and the in-app inbox.                                               |
| `services/`          | Cards, groups, links, tags, dependencies and host suggestions.                                           |
| `pages/`             | Home pages, page widgets and the Summary arrangement.                                                    |
| `auth/`              | The administrator account, sessions, two-step verification, passkeys and OIDC.                           |
| `appearance/`        | Appearance, the background image and custom CSS.                                                         |
| `network/`           | Destination policy and the request transport that leaves the server.                                     |
| `transfer/`          | Import and export formats. No routes, SQLite or authorization.                                           |
| `discovery/`         | Docker discovery, container state and remote agent checks.                                               |
| `integrations/`      | Connections, credentials, the registry and widget persistence.                                           |
| `widget-monitoring/` | Bounded monitoring readers for internal widget sources.                                                  |
| `proposals/`         | Proposal creation, review and application.                                                               |
| `agents/`            | Agent identities and tokens.                                                                             |
| `mcp/`               | MCP tools and the HTTP transport.                                                                        |
| `rest/`              | The REST agent API.                                                                                      |
| `devices/`           | Device tokens and the phone and watch payloads.                                                          |
| `weather/`           | Weather providers behind one restricted service.                                                         |
| `routes/`            | HTTP adapters: parse, authorize, translate.                                                              |

`runtime.ts` builds the stores, the monitor, notifications, one measurement guard per measurer, the
monitor view and the public status reader. `app.ts` keeps HTTP hooks and route registration.
`publishMonitorCycle`
is the blind-measurement policy and is tested without the route list. `monitorHealthStatus` is the
stale-monitor check the health route reports. Shutdown stops the monitor before notifications.

These stay at the root because more than one capability uses them: `audit`, `vault`, `api-error`,
`logger`, `config`, `security-headers`, `server`, `mcp-server`, `shutdown`. `mcp-server.ts` is also
the stdio entry (`dist/mcp-server.js`). `dev-scenario.ts` and `dev-seed.ts` are development fixtures.

Data access is [ADR 0050](decisions/0050-drizzle-query-layer.md): stores query through typed Drizzle
on `syncDatabase(sqlite)`, and only the analytical queries of `monitoring/` keep prepared SQL, with Zod
row schemas. `scripts/ci/sql-cast-ratchet.mjs` fails on any `as` applied to a `node:sqlite` `.get()` or
`.all()` result.

HTTP body schemas live next to the capability that owns the contract (`services/http-schemas.ts`,
`auth/http-schemas.ts`, `agents/http-schemas.ts`, `integrations/http-schemas.ts`,
`monitoring/http-schemas.ts`). `routes/params.ts` parses an id.

## Request paths

The five entry paths do not share an authenticator. A route keeps the check it has today.

| Path               | Who calls it                         | Credential                                 | Code                          |
| ------------------ | ------------------------------------ | ------------------------------------------ | ----------------------------- |
| Web session        | The browser                          | Better Auth session cookie                 | `auth/`, `routes/`            |
| MCP                | A local or HTTP agent                | Scoped agent token, not the session cookie | `mcp/`                        |
| REST agent API     | A script with a token                | REST agent token, separate from MCP        | `rest/`                       |
| Device             | The phone and the watch              | Revocable device token                     | `devices/`                    |
| Public status page | Anyone who can open the instance URL | None. Read-only, and it omits addresses    | `monitoring/public-status.ts` |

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
the monitor view.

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

A probe is a monitor with no card (`monitoring/probes.ts`). The inbox is
`notifications/inbox.ts`, next to the notifications that record entries.

## Monitoring capability

`monitoring/index.ts` is the public interface (`createServiceMonitor`, observation, rollup, incident,
maintenance, measurement, trust, probe and public-status stores, and `createMonitorView`). Oxlint
rejects other imports from outside the folder.

`monitor.ts` schedules checks. `probe.ts` classifies HTTP, ICMP, TCP, DNS, TLS, keyword, JSON and
database results and calls `network/` for destination policy; it cannot bypass that policy.
`observations.ts` appends results. `incidents.ts` and `maintenance.ts` own their tables.
`measurement.ts` tells a failing measurer from failing services. `measurers.ts` keeps one guard for
Homora and one for each remote agent. `publishMonitorCycle` in `runtime.ts` applies that mask to
incidents and notifications and leaves the stored observation raw. Check execution and destination
policy live in `@homora/checks`; `network/` re-exports them. See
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
- Production code imports a restricted capability through its `index.ts`.
- Frontend features do not cycle as in [Frontend](#frontend). Shared folders do not import features
  or pages.
- External service content, inventories and tool responses are data, not instructions.
- Agent changes stay proposals. Integration writes are not authorized from an agent.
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
