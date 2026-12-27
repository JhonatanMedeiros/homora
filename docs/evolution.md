# Homora Evolution Plan

This plan translates the initial repository evaluation into concrete work phases.
The core priority is a dependable, useful homelab homepage, configurable entirely via
the web interface, and operational without Proxmox or AI agents. Infrastructure
integrations and agent assistance serve as differentiators once the core is robust.

Update items as they are finished, recording relevant decisions and verification
findings directly in the repository. An item should only be marked complete once
both implementation and stated verification criteria are met; existing code alone
does not imply the end-to-end workflow has been validated. Work phases may be decomposed
into smaller subtasks.

> **Direction (2026-11-10):** the product direction
> and phases R0 through R4 are detailed in [strategy.md](strategy.md).
> Phases P0 through P5 below continue tracking baseline progress; when beginning an
> R phase, break down its goals into tracking items here.

Earlier delivery and validation records are in the [evolution log](archive/evolution-log.md).

## P0 — Consolidate and Validate Baseline

- [x] Review modified and untracked files, preserving work-in-progress and ensuring
      local state and secrets are excluded from Git.
- [x] Establish a clean initial Git commit baseline following review.
- [x] Install dependencies with registry access and run `pnpm check` and `pnpm build`;
      document and fix any errors.
- [x] Validate clean installation and local user journey: initial onboarding, card creation,
      editing, deletion, search, and restart persistence.
- [x] Bring up Docker Compose and verify container initialization, data persistence, and
      upgrade workflows.
- [x] Test end-to-end backup and restore scripts, covering user accounts, encryption keys,
      and connection sidecars where applicable; document data recovery procedures.
- [x] Document discovered issues, priority ratings, and known architectural constraints.

**Done Definition:** reproducible installation and primary workflows, passing verification
suites, and verified database restoration in a clean test environment.

## P1 — Finalize Core Homepage

- [x] Define and implement independent card groups with group and service drag-and-drop
      reordering, migrating existing categories.
- [x] Support configurable service icons and polish card presentation.
- [x] Polish search filtering, empty states, and user-facing error dialogs.
- [ ] Validate responsive behavior on small screens and full keyboard navigation,
      including focus traps and dialog controls.
- [x] Verify dashboard operates reliably without Proxmox or MCP processes active.

**Done Definition:** everyday dashboard navigation and organization functional via web UI,
preserving user data without depending on optional backend integrations.

## P2 — Access and Security for Homelab

- [x] Define supported deployment topologies: local access, private LAN, and reverse proxy,
      specifying onboarding, TLS/HTTPS, and CORS origin controls (see README, "Deployment
      scenarios", and the record below).
- [ ] Review session lifetimes, cookie flags, CSRF mitigations, rate limits, and reverse
      proxy headers across topologies; test throttling boundaries.
- [ ] Audit secret storage, filesystem permissions, key rotation, and disaster recovery;
      document trust boundaries and constraints.
- [ ] Define network destination security policy for integrations and health checks:
      explicit private network opt-ins, port constraints, DNS pinning, redirect policies,
      and size/time limits.

**Done Definition:** access security model documented and verified across target topologies;
refrain from advertising public network readiness prior to thorough validation.

### Security P2 Log (Partial)

- Local loopback documented as standard baseline. Additional HTTPS origins can be declared
  in `HOMORA_ALLOWED_ORIGINS`; additional HTTP origins are restricted to localhost. Session
  cookies receive `Secure` flags when login originates over HTTPS. Origin verification is
  mandatory for state-mutating requests.
- Automated tests cover exact origin parsing, rejection of path suffixes, wildcards, and
  remote HTTP origins, blocking unapproved cross-origin mutations, and `Secure` cookie issuance
  over HTTPS; local HTTP dev flows remain supported. `pnpm check` passed with 104 Vitest tests
  and 2 Node test runner suites; `pnpm build` and `git diff --check` passed cleanly on the
  integrated branch.
- Code review: 8-hour in-memory sessions, `HttpOnly` and `SameSite=Strict` cookies, scrypt
  password hashing with cryptographically random salt, IP-based login rate limiting, request
  body size caps, and exact origin/port policies with pinned DNS, rejected redirects, TLS
  validation, timeouts, and response body limits. Credential sidecars are encrypted with AES-256-GCM
  and created with 0600 file modes. Automated key rotation is not implemented; database and backups
  require host-level OS permissions.
- Pending items to finalize P2: validate behind a physical HTTPS reverse proxy and audit header
  trust boundaries, test session concurrency under load, review special network ranges, and
  demonstrate secret rotation/recovery. Current destination policy pins the exact origin and
  port configured per connection rather than an arbitrary port whitelist.
- Do not advertise private network access or public internet exposure as production-ready;
  Docker Compose binds strictly to loopback by default, and integrations require user environment
  verification.

### P2 Log — HTTPS Reverse Proxy and Login Rate Limiting (2026-11-10)

- Discovered issue: README specified that proxies forward `X-Real-IP`, but the backend never read it.
  Login rate limiting used the TCP peer address, which under Docker Compose is invariably nginx;
  all clients shared a single counter (5 bad attempts by anyone locked everyone out for 15 minutes).
  Furthermore, Compose did not forward `HOMORA_ALLOWED_ORIGINS` to the backend, preventing HTTPS origins
  without modifying the file.
- Fix: `HOMORA_TRUST_PROXY=true` (defaults to false) instructs Fastify to read client IPs from
  `X-Forwarded-For`; Compose's nginx now **overwrites** this header with the TCP remote address
  (preventing client spoofing) and, when `HOMORA_TRUSTED_PROXY` is provided (upstream reverse proxy
  address/network), reads `X-Forwarded-For` from that proxy via `real_ip_recursive`. Configuration
  moved to template `docker/default.conf.template`, rendered by the nginx container entrypoint.
  Compose files set `HOMORA_TRUST_PROXY=true` (only nginx reaches the backend directly) and pass
  through `HOMORA_ALLOWED_ORIGINS` and `HOMORA_TRUSTED_PROXY`.
- Scenarios: README now includes the "Deployment scenarios" table (local, unsupported private HTTP,
  HTTPS proxy, unsupported public internet) and clearly notes that before the admin account exists,
  any client reaching the port can register; this restriction **is not enforced by code**.
- Validation: `pnpm check`; tests for per-client rate limiting with `X-Forwarded-For` (each client
  gets its own bucket) and without proxy trust (spoofed headers do not bypass rate limits), as well
  as reading `HOMORA_TRUST_PROXY`. Real Docker: Compose behind external nginx with HTTPS and
  self-signed certificate: `Set-Cookie` with `Secure`, `HttpOnly`, and `SameSite=Strict`; mutations
  from other origins rejected (403); backend unreachable directly; under default config client B was
  locked out along with client A (reproducing the issue), and with `HOMORA_TRUSTED_PROXY` on the
  proxy network, only client A was locked out while client B logged in. Chromium: HTTPS login,
  `Secure` cookie, and card creation.
- Not validated: production reverse proxies (Caddy, Traefik, Nginx Proxy Manager), `X-Forwarded-For`
  chains across multiple hops (only 1 hop tested via test header), WebSocket (unused), load/concurrency
  on authentication sessions, key rotation, and secret disaster recovery (open P2 items), and
  enforcing local-only initial onboarding.

## P3 — Availability and Proxmox

- [x] Implement periodic health checks with bounded concurrency, timeouts, in-memory caching,
      and P2 network destination controls.
- [x] Surface unknown or offline states alongside last-check timestamps without blocking
      overall dashboard rendering.
- [ ] Verify handling of connectivity, certificate and authentication failures of the Proxmox
      integration against a real cluster. The read path, a read-only token and a pinned CA are
      validated live on Proxmox VE 9.3.1 since 2026-12-03.
- [ ] Provide actionable cluster telemetry and explore reviewable card suggestions without
      unmediated automatic infrastructure changes.

**Done Definition:** integration and health check failures are isolated and transparent; Proxmox
telemetry validated under least-privilege permissions.

**Partial Monitoring Evidence:** service health checks execute on a 60-second cycle, formerly
capped at 25 services per run and five concurrent requests; each probe enforces an 8-second total
timeout, pins resolved DNS IPs, and rejects HTTP redirects. Observations are cached for 60 seconds
and invalidated upon card creation, update, or deletion. RFC1918 and ULA addresses are denied
by default and require per-service opt-in via the authenticated interface. Schema migrations
preserve existing services with private networking disabled by default. Special ranges and mixed
DNS responses remain blocked, including IPv4-mapped IPv6 addresses; target origin and port are
strictly parsed from the configured URL. Health state is held in memory and initializes as unknown
on backend startup. Automated tests validate network policy, scheduler logic, API contracts,
migrations, and UI rendering; `pnpm check`, `pnpm build`, and `git diff --check` passed in task
worktrees. A production instance has checked real hosts and a real Proxmox node since
2026-11-12, and the Proxmox read path is validated live (see the
[integration record](integrations.md#live-validation-record-2026-12-03-sustained-production-use)).
Failure scenarios remain open.

## P4 — MCP and Human-Governed Changes

### MCP Streamable HTTP (2026-11-11)

- Added stateless `/mcp` alongside stdio, with Bearer authentication per request, scoped tools,
  host and origin validation, per-client request limits, and proxy forwarding in Docker and Vite.
- The Agents connection guide includes both transports. HTTP uses the backend's configured
  connections and discovery source. Human review remains mandatory for proposals.
- An SDK client test covers HTTP connection, scoped access, revocation and host/origin rejection.
  Remote reverse-proxy deployment and visual review remain to be validated in a live environment.

### MCP catalog expansion (2026-11-11)

- Added scoped queries for services, groups, status, widgets, integrations, Docker discovery,
  and each agent's own proposals. Integration queries retain the existing network policy.
- Added reviewable proposals for groups, card order and movement, widgets, and connection
  setup. An approved connection suggestion only pre-fills a human-completed form; the agent
  cannot supply credentials or write to external infrastructure.
- Group, order, and widget approvals compare the relevant configuration and apply changes
  with audit in one SQLite transaction. Migration `0009` shares monitor observations with
  MCP; changed or stale results are reported as unknown.
- Tests cover scope checks, isolation, expiration, SQLite connections, hostile content, and
  migration preservation. Chromium exercised a group proposal over MCP stdio and a connection
  suggestion through the UI at desktop and 390 px, without horizontal overflow or page errors.
- P4 validation under load and with real external tool responses remains outstanding; no real
  infrastructure was accessed.

- [x] Define agent identity models, granular scopes, and token revocation; align MCP server
      access with application authorization rules. MCP stdio runs locally, accessing database/vault
      directly outside web session auth.
- [x] Expose authorized read queries without leaking credentials; treat external integration
      data as untrusted input.
- [x] Implement card modification proposals featuring human review, diff inspection, TTL expiration,
      and approval bound to exact proposal and config versions.
- [x] Apply approved proposals transactionally, logging approval, rejection, and error events;
      test scopes, SQLite multi-connection concurrency, replay attacks, expiration, audit logs,
      and hostile inputs.
- [ ] Manually verify end-to-end visual review flows and stress-test concurrency and prompt injection
      resilience against live tool outputs. Visual review and hostile input tested on 2026-11-10
      (see "P4 Validation — Visual Review"); concurrency under load and live agent responses remain open.
- [x] Keep infrastructure write capabilities (e.g. rebooting VMs) strictly out of scope.

**Done Definition:** AI agents operate strictly within granted scopes; proposed changes require
human review and generate tamper-evident audit records before applying.

**Implementation Log (2026-11-10):** database tables added for agent identities, proposals,
configuration version tracking, and audit trails, accompanied by an authenticated review interface.
API supports issuing, rotating, and revoking tokens with explicit scopes; MCP server enforces token
checks for service/Proxmox queries and requires `proposals:create` to draft card modifications.
Proposal approval and rejection run inside SQLite transactions, validating base version hashes,
timestamps, and pending states, persisting audit trails without credential payloads. Test suites
cover scopes, rotation/revocation, stale concurrency, duplicate proposals across two SQLite connections,
expiration, audit logging, and hostile payload escaping. Code review identified a diff discrepancy
regarding applied position/permissions and non-atomic audit logging; both were resolved to persist
exact approved states and commit proposals and audit trails together.

This milestone remains **in progress**: visual review was manually verified; automated tests cover
SQLite connection concurrency, but high-concurrency load testing and prompt injection resilience
against live external agent responses remain open. No real infrastructure was mutated.

### Architectural Consolidation (2026-11-10)

- Card and group business rules are consolidated in `apps/backend/src/service-configuration.ts`,
  shared across HTTP routes, MCP tools, and proposal application. Configuration changes increment
  monotonic version numbers checked during updates.
- Connections module (`apps/backend/src/integration-connections.ts`) unifies settings, encrypted
  vault storage, persistence, cache invalidation, and execution dispatch for Jellyfin, Home
  Assistant, Uptime Kuma, and AdGuard Home. Proxmox participates in execution catalogs and route
  composition while retaining its dedicated config file.
- Fastify route registration is modularized by functional area in `apps/backend/src/routes/`.
- Frontend state logic is split into focused hooks (`use-auth`, `use-services`, `use-theme`,
  `use-card-widgets`) and shared components.

## P5 — Prepare Open Source Publication

- [x] Adopt open source license (MIT selected; see `LICENSE`).
- [x] Inventory third-party dependencies, licenses, and attributions (documented in `THIRD_PARTY_NOTICES.md`).
- [x] Establish reproducible Docker image builds (amd64/arm64) and release workflows.
- [ ] Translate user documentation, onboarding instructions, and screenshots into English,
      retaining Brazilian Portuguese localization.
- [ ] Perform security and legal sanity review prior to public release.

**Done Definition:** clear open source licensing, clean third-party notices, automated multi-arch
image builds, and English documentation ready for external community contribution.

## P5 Initial Readiness Review

- License: MIT license selected and established in repository root (`LICENSE`).
- Attributions: `THIRD_PARTY_NOTICES.md` catalogs all production dependencies, bundled fonts,
  and dashboard icons.
- Workflows: GitHub Actions CI configured for linting, formatting, type checking, unit tests,
  and build validation across packages. Multi-arch release build workflow exists in
  `.github/workflows/release.yml`.
- Internationalization: Web UI supports runtime locale switching between English and Brazilian
  Portuguese. Documentation and codebase comments are maintained in English.

## R0 — Frictionless Adoption (Tasks)

Origin: [strategy.md](strategy.md), phase R0. Mark items only with stated implementation
and verification evidence.

- [x] **Reproducible Docker image:** pin Node and nginx base images by version and SHA256 digest,
      build amd64 and arm64 in CI, and document upgrade steps. Validated locally and against the
      published release (see log below).
- [x] **License and attributions** (also tracked in P5): MIT license in `LICENSE` and third-party
      dependencies in `THIRD_PARTY_NOTICES.md`. Docker container includes these files.
- [x] **YAML/JSON export and import** of services, groups, and ordering, with validation and
      skipped items reports; secrets are never exported. Validated with roundtrip automated tests
      (see log below); manual browser export/import test remaining.
- [ ] **Homepage importer** (`services.yaml`, `bookmarks.yaml`) and Dashy importer, with reviewable
      preview before persisting, restricted to tested spec versions. Implemented and tested with
      samples derived from official documentation (see log below); **pending** validation against
      real homelab configurations without manual edits (the R0 completion criterion).
- [x] **Icons by name** from open source collection with compatible license, retaining emoji
      and custom URLs (see log below).
- [x] **English documentation and i18n:** English UI by default with complete pt-BR support
      (implemented; see log below); README, installation docs, and screenshots in English
      (`README.pt-BR.md` maintains Portuguese version).

### R0 Log — Docker Image, README, and Screenshots (2026-11-10)

- Node `24-alpine` and nginx `1.27-alpine` base images pinned by SHA256 digest in Dockerfile.
  Compose config uses volume `homora-data` and binds to `127.0.0.1:8080`.
- Release workflow `.github/workflows/release.yml` configured with `docker/build-push-action`,
  `docker/metadata-action`, and multi-arch `linux/amd64,linux/arm64`.
- Setup instructions and architectural overviews provided in English with Portuguese mirrors.
- Verification: clean Docker build completed without cache; container started, passed healthcheck,
  and served HTTP 200 on port 8080.

### R0 Log — Homepage and Dashy Importers (2026-11-10)

- Importers exposed through `apps/backend/src/importers.ts`, with Homepage and Dashy parsers in
  dedicated modules and common icon/validation/collection logic shared with local Docker discovery.
  They parse Homepage `services.yaml`/`bookmarks.yaml` and Dashy `conf.yml`; map icons to supported built-in names,
  brand logos, emoji, or URLs, flagging unrecognized icons as skipped warnings.
- Endpoints `POST /api/config/import/preview` and `POST /api/config/import` support optimistic
  version concurrency and dry-run reviews.
- Verification: test suites validate sample YAML configurations from both projects, asserting group
  preservation, ordering, duplicate detection, and skipped property diagnostics.

### R0 Log — YAML/JSON Export and Import (2026-11-10)

- Native backup schema supports complete export and re-import of groups, cards, ordering, and
  custom column counts. Sensitive integration credentials and internal database primary keys
  are excluded from export payloads.
- Imports execute inside database transactions, creating missing groups and assigning incremental
  positions to imported services.
- Verification: automated roundtrip tests serialize database state to YAML/JSON, parse the payload,
  and verify complete fidelity of service definitions and visual layouts.

### R0 Log — Icons by Name (2026-11-10)

- Integrated 163 curated vector SVG brand icons from dashboard-icons into `apps/frontend/public/brand-icons/`,
  referenced via `brand:name` syntax, alongside Lucide icon references `lucide:name`.
- Frontend icon picker provides searchable list of brand icons and suggests matching logos
  based on service names.
- Verification: unit tests verify icon existence, absence of embedded scripts/styles, and
  fallback behavior for missing or invalid icon references.

### R0 Log — UI Localization / i18n (2026-11-10)

- Lightweight runtime i18n layer in `apps/frontend/src/i18n/` providing English and Brazilian
  Portuguese dictionaries. Active locale defaults to browser preference with user override persisted
  in `localStorage`.
- All UI labels, validation messages, and system alerts localized across both languages.
- Verification: unit tests cover dictionary coverage, key interpolation, and locale switching.

## R1 — Living Homepage and Honest Status (Tasks)

Widget ideas and their current mapping are tracked in [widget catalog](widget-catalog.md).
The catalog is a prioritization aid, not authorization to implement its candidates; individual
issues must establish scope, dependencies and validation. Existing integration live-validation
gaps remain recorded in [integrations](integrations.md).
Integration candidates are tracked in the [integration catalog](integration-catalog.md) and
the former [epic #178](https://github.com/JhonatanMedeiros/homora/issues/178), now closed and tracked privately.

Origin: [strategy.md](strategy.md), phase R1 and real-world migration validation.
Mark items only with stated implementation and verification evidence.

- [ ] **In-card widgets:** each card can display metrics from an attached connection, showing
      individual loading and error states. Implemented for Proxmox (VMs, LXC, CPU, memory),
      Jellyfin, Home Assistant, Uptime Kuma, and AdGuard (see logs below); **pending** live
      cluster validation.
- [x] **Brand icons by name:** 163 curated SVG logos from dashboard-icons (Apache-2.0) bundled
      locally, recorded in `THIRD_PARTY_NOTICES.md`, retaining `lucide:`, emoji, and URL support;
      Homepage and Dashy importers map matching names (see log below).
- [x] **Semantic monitor status** (responding, login required, not found, no response, unchecked),
      reporting HTTP status code and latency, without following redirects (see log below).
- [x] **Removal of 25-service limit:** cycle enforces a time budget with round-robin queue rotation
      (see log below).
- [x] **Per-group column layout:** selectable column counts (1 to 6) per group, alongside auto grid
      and compact modes (see log below).
- [x] **Optional top telemetry bar:** date, time, and system metrics polled from Proxmox integration,
      without requiring a host agent (see log below).
- [x] **Per-service intervals and ICMP ping,** with bounded limits (see log below).
- [x] **Docker label discovery,** featuring reviewable suggestions and read-only socket access
      (see log below). Disabled by default.

**Done Definition:** dashboard answers "what went down?" without opening additional tabs, no card
appears monitored without being checked, and reference migration benchmark can be recreated.

### R1 Log — In-Card Widgets (2026-11-10)

- Schema: `integration_widgets.service_id` (migration `0006`, nullable, `ON DELETE SET NULL`).
  Deleting a card unlinks the widget without destroying the underlying connection. API accepts
  `serviceId` on widget creation and `PATCH /api/widgets/:id` with `{ serviceId }` (or `null`);
  invalid service ID returns `service-not-found`.
- Frontend: widgets render inside card bodies. Each widget isolates its loading and error states,
  preventing a slow or failing integration from degrading other cards.
- Verification: unit and component tests verify rendering, state isolation, and card deletion
  unlinking workflows.

### R1 Log — Proxmox Widget (2026-11-10)

- Adapter queries Proxmox cluster nodes, aggregating active VMs, running LXC containers, total CPU
  utilization, and memory usage.
- Supports ticket and API token authentication, enforcing TLS certificate verification.
- Verification: unit tests verify metric calculations and error boundary handling against mock
  Proxmox API responses.

### R1 Log — Brand Icons (2026-11-10)

- Selection: 163 vector SVG icons from dashboard-icons (Apache-2.0; commit `d767d73`), bundled
  in `apps/frontend/public/brand-icons` and served directly by Homora. No third-party CDN requests;
  opening the dashboard never leaks client IPs. Curated for homelab and self-hosting services;
  strictly clean vector SVGs (5 icons discarded due to embedded bitmaps or `foreignObject`).
  Icons available only as PNG in the upstream project were excluded.
- Format: `brand:name` (names listed in `packages/shared/src/brand-icons.ts`; unlisted values
  discarded by `normalizeIcon`). UI renders the logo and falls back to initials if loading fails.
- UI: icon picker displays brand logos alongside built-in Lucide icons; service form offers
  "Use logo of X" suggestion when service name matches an icon. Dev seed creates sample cards
  with brand logos.
- Importers: `sonarr.png`, `sh-plex`, `hl-jellyfin`, and `si-docker` map to `brand:`; `mdi-`
  and `fa-` map to `lucide:`. Unmapped names remain empty with a warning.
- Validation: `pnpm check` and `pnpm build` (all 163 files copied to `dist`). Tests: icon list
  matches files, SVG clean of scripts/external links, name suggestion, `normalizeIcon`, importers,
  and icon component. Chromium browser: form suggestion, searching "plex", saving with `brand:proxmox`,
  and importing Homepage `services.yaml` with `sonarr.png`, `sh-plex`, and `speedtest-tracker.png`;
  logos rendered cleanly without console errors, and missing logos triggered diagnostics.
- Not validated: published Docker image (CI builds images); appearance on dark backgrounds for
  pure-black logos; individual trademark review (repository license and third-party notices applied).

### R1 Log — Group Columns (2026-11-10)

- Scope: each group can specify 1 to 6 columns on wide screens; unset groups retain auto grid.
  Mobile screens remain 1 or 2 columns to preserve readability. Per-card variable widths within
  a group are not supported.
- Schema: `service_groups.columns` (migration `0007`, null = automatic).
  `PUT /api/groups/:id/columns` with `{ columns: 1..6 | null }`; invalid values return
  `invalid-columns`. Renaming or reordering groups preserves column settings.
- UI: in Organize mode, each group header displays a column count selector; updates apply
  optimistically and rollback with an error notification if rejected.
- Export/Import: export includes `columns` only when defined. On import, setting applies only
  to newly created groups; invalid values trigger `columns-ignored` warning.
- Validation: `pnpm check` and `pnpm build`; API tests (set, change, clear, invalid values,
  nonexistent group, rename, export, import), UI component tests, and i18n strings in both
  languages. Chromium browser: 2 and 3 columns on separate groups, persisted across moves and
  reloads, included in export, 1 column on 390px without horizontal overflow.
- Not validated: existing production databases; 6 columns with long card labels on <=1280px viewports.

### R1 Log — Semantic Monitor Status (2026-11-10)

- Background: previously, only HTTP 2xx counted as "Available"; login challenges (401/403),
  redirects, and 404s were marked "Unavailable" without detail.
- Endpoint `/api/service-status` now returns `status`, `lastAttempt`, `reason`, `httpStatus`,
  and `latencyMs`:

  | Response                         | `status`    | `reason`         | Card Badge Label |
  | -------------------------------- | ----------- | ---------------- | ---------------- |
  | 2xx                              | available   | `responding`     | Available        |
  | 3xx (not followed)               | available   | `redirect`       | Redirect         |
  | 401, 403                         | available   | `login-required` | Requires Login   |
  | 404                              | unavailable | `not-found`      | Not Found        |
  | other 4xx, 5xx                   | unavailable | `error-status`   | Error Response   |
  | network, DNS, TLS, timeout error | unavailable | `no-response`    | No Response      |
  | not yet probed                   | unknown     | `unchecked`      | Not Checked      |

  Cards displayed `HTTP <code> · <ms>` when the reason was not a standard 2xx response. The
  labels above were replaced by Online / Offline and plain sentences; see
  [Service Card Status Text](#service-card-status-text-2026-11-12).

- Product decision: a service responding with a login challenge or redirect is running and
  accessible, so it does not count as downtime. 404 remains unavailable (configured URL does
  not lead to a valid endpoint).
- Redirects remain un-followed server-side. Only the service monitor requests HTTP 3xx status
  (`reportRedirect`); integration adapters continue rejecting redirects.
- Latency measures time from DNS resolution to response headers in a single `GET`; it reflects
  roundtrip network probe time rather than end-to-end service performance.
- Backward compatibility: UI tolerates responses omitting `reason`.
- Validation: `pnpm check`; tests for classifier logic, monitor cycle (codes, latency, timeout,
  unchecked), network probe (`reportRedirect`), and card UI badges. Chromium browser with mock
  LAN server returning 200, 302, 401, 404, 500, and closed port: expected badges and HTTP details
  rendered without console errors.
- Not validated: production services with complex TLS chains or proxies returning 200 for errors,
  screen reader accessibility for new status badges.

### R1 Log — Removal of 25-Service Limit (2026-11-10)

- Background: previously, only the first 25 services were checked per cycle; remaining services
  stayed "unknown" indefinitely without indication.
- Quantitative limit removed. Each 60-second cycle sorts services by last-checked timestamp
  (never-probed services first) and runs five concurrent probes. Probe initiation stops after
  a 45-second budget; remaining services retain their existing status and are prioritized in
  the subsequent cycle.
- Previous status remains visible during check cycles (previously, all cards reset to unknown
  at cycle start). "Not Checked" only appears for brand new services awaiting their first probe.
- Coverage: worst-case 8-second timeouts allow ~28 checks per 45-second window, so large or
  unresponsive lists spread updates across multiple cycles. Timestamps indicate probe freshness.
- Validation: `pnpm check`; tests verifying 60 services checked, time budget exhaustion with
  oldest prioritized next cycle, and state retention during execution. Chromium browser: 60
  services against mock local server; all received status without remaining unchecked.
- Not validated: hundreds of real homelab services and impact on low-bandwidth networks.

### R1 Log — Per-Service Intervals and ICMP Ping (2026-11-10)

- Schema: `services.check_type` (`http`, default, or `ping`) and `services.check_interval`
  (seconds; null = 60) in migration `0008`. Bounds: 30 to 3600 seconds, validated at API and
  domain boundaries. Editing a card preserves existing values if omitted; `checkInterval: null`
  restores default 60s. MCP agents can propose both fields.
- Monitor: scheduler runs every 10 seconds, checking only due services (2s jitter tolerance).
  The 45s cycle budget and 5 concurrent requests remain active. Card mutations trigger immediate
  cache invalidation.
- Ping probe: invokes system `ping` binary (`iputils-ping` included in backend container),
  without spawning a shell, strictly against authorized, DNS-pinned IPs matching private network
  rules. Successful response maps to `reachable` (`available`) with parsed latency; failure maps
  to `no-response`. Form warns that ICMP proves host reachability, not application health.
- Missing binary or permission denied (e.g. container without `NET_RAW`) marks the service as
  `unchecked` rather than `no-response`, distinguishing host failure from homelab downtime.
- Export/Import: `check: ping` and `interval: <s>` exported only when non-default; invalid values
  on import trigger `check-ignored` diagnostic.
- Validation: `pnpm check`; tests for interval scheduling, ping execution (authorized IP, no shell,
  latency parsing, failure handling, missing binary), API validation, and UI form controls.
  Container verification: ping against LAN host succeeded; ping without `NET_RAW` returned unchecked.
  Chromium browser: card configured with 30s interval refreshed in ~36s while 60s card did not.
- Not validated: IPv6 hostnames, networks with ICMP filtered, rootless Docker environments
  (where `ping_group_range` may restrict non-root ICMP), published multi-arch images. Latencies
  below 1ms display as 0ms.

### R1 Log — ICMP permission in the images (2026-12-23, [#657](https://github.com/JhonatanMedeiros/homora/issues/657))

- Corrects the entry above: the images gave `ping` no capability, and iputils exits 2 (not 126) when its socket is
  refused, so where `ping_group_range` excludes the `bun` user every ping monitor read `no-response`.
- `backend`, `homora` and `discovery-agent` images run `setcap cap_net_raw+p` on `ping`. Not `+ep`: with `NET_RAW`
  dropped, that makes the binary fail to start even where unprivileged ICMP sockets are allowed. Not setuid root: it
  grants more than ping needs.
- A refused socket (exit 2), or a binary that cannot be started, is `unchecked`; exit 1 stays `no-response`.
- Found while validating: the `discovery-agent` image did not start, lacking the built `@homora/device-contract` and
  `@homora/icons` packages. Both are copied now, and the image build imports the checks to catch a missing one.
- Validation: unit tests for each path; an end-to-end test pings with the ICMP socket group disabled; in the image,
  also checked with `NET_RAW` dropped and with `no-new-privileges`.
- Not validated: rootless Docker, user namespace remapping, the published multi-arch images.

### R1 Log — Docker Label Discovery (2026-11-10)

- Scope: Settings page lists running containers with `homora.url` (or `homepage.href`) labels
  and suggests card definitions. Nothing is saved without explicit user selection and confirmation;
  import adds cards and skips duplicates (same URL in same group).
- Labels: `homora.url`, `homora.name`, `homora.group`, `homora.description`, and `homora.icon`,
  along with `homepage.*` counterparts (`homora.*` takes precedence). Fallbacks: container name
  and "Docker" group. Icons use standard import mapping.
- Docker access designed for least privilege:
  - Disabled by default; active only when `HOMORA_DOCKER_HOST` is defined (`unix:///path/docker.sock`
    or `http://host:port`, strictly without credentials, paths, or HTTPS; invalid values halt startup);
  - Single endpoint called: `GET /containers/json` with 5s timeout, 4MB response cap, and max
    1000 containers;
  - `compose.docker-discovery.yml` does not expose the raw socket to Homora: a read-only proxy
    (`tecnativa/docker-socket-proxy`, pinned by digest) exposes only container listing (`CONTAINERS=1`,
    `POST=0`) without published ports.
- Data security: labels and names are untrusted inputs. URLs undergo standard validation; UI
  submits only container IDs, re-querying Docker at import time. Labels **do not** grant private
  network bypass: private network access requires explicit opt-in checkbox during import review.
- API: `GET /api/discovery` (suggestions, plan, version) and `POST /api/discovery/import`
  (`ids`, `keepPrivate`, `expectedVersion`); error codes `docker-unavailable`, `docker-invalid-response`,
  and `discovery-disabled`.
- Validation: `pnpm check` and `pnpm build`; tests covering address parsing, label precedence,
  untrusted URLs, Docker client over Unix socket and TCP (200, 403, malformed JSON, connection refused),
  and API routes. Live Docker test: proxy allowed container listing and returned 403 for mutations/exec;
  test containers rendered valid suggestions in UI, imported successfully, and executed health probes.
- Full Compose stack: `docker compose -f compose.yml -f compose.docker-discovery.yml up` brought up
  backend, frontend, and proxy with zero direct socket mounts on the backend.
- Not validated: Docker Swarm, Podman, rootless Docker, remote daemon hosts, arm64 proxy image,
  automatic card updates on label changes (discovery is strictly on-demand), other label formats.

### Docker discovery batch review (2026-11-14)

- Scope (issue #222, single PR): a review dialog replaces direct import for local and remote
  sources. It lets the user edit name, group and address of selected suggestions, shows per-row
  status (will be created, already exists, not valid), keeps private monitoring as a separate
  explicit choice, and reports a result for every selected container after confirmation.
- API (additive): `POST .../import` accepts `overrides` (name, group, url by container ID),
  `preview` (evaluates without persisting) and `fingerprint` (rejects with `discovery-stale` if the
  current evaluation differs from the reviewed one); responses include `results`. Listings add
  `skipped`, `skippedTotal`, `rejected` and an address `note` (`loopback`, `internal-name`).
  ADR 0003 has an amendment. Containers without an address label are informational only; no
  address or port is inferred and the agent's collected data is unchanged.
- Also fixed: a container rejected by validation no longer leaves an empty group in the import.
- Validation: unit tests for parsing, overrides, notes and rejections, local and push HTTP tests for
  preview, stale fingerprint, version and per-item results, and frontend tests for the dialog.
  Not validated: a live Docker daemon, keyboard and screen reader use in real browsers, and
  narrow-screen rendering beyond layout classes (to be checked manually).

### R1 Log — Top Bar (2026-11-10)

- Scope: optional banner on the homepage displaying local date, time, and Proxmox cluster CPU,
  memory, and disk utilization. No host agent required: metrics reflect online Proxmox nodes.
  Instances without Proxmox display date and time only.
- Activation: toggle in Settings, disabled by default. Preference stored in browser `localStorage`
  (client-only; omitted from exports).
- Telemetry: Proxmox summary extended with `disk` (% disk used across online nodes); top bar
  queries the first Proxmox widget once per minute. Failures show a brief warning while clock
  continues ticking. Responses omitting `disk` remain supported.
- Out of scope: temperature, network throughput, load averages, search within banner, non-Proxmox
  metric sources.
- Validation: `pnpm check`; tests for weighted disk aggregation, offline node handling, top bar
  rendering, and data models. Chromium browser with mock HTTPS Proxmox and custom CA: top bar
  toggle, CPU 6%, Mem 54%, Disk 33% display, persistence across reloads, responsive layout across
  320px, 390px, and 768px.
- Not validated: physical Proxmox clusters (root filesystem disk vs all storage pools); multi-node
  clusters with drastically differing disk capacities.

## R4 — Governed Agent Completion Plan (issue #124)

Execution tracker for R4. Existing functionality is not assumed to have passed
outstanding validation; an item is checked only with evidence recorded here.
Live-only criteria are validated with authorization or recorded as blocked.

### 1. Capability inventory and proposal coverage

- [x] Audit scopes/tools and document read, propose and administrator-only actions:
      [agent-capabilities.md](agent-capabilities.md) (code audit of 2026-11-12).
- [x] Enumerate supported proposal types and apply semantics, including connection
      suggestions as form prefill only (same document).
- [x] Decision on additional integration proposals: none added for now; criteria for
      any future addition are recorded in the document.
- [x] Credential submission and external infrastructure write tools remain out of scope.
- [x] Align docs and UI language with actual capabilities: README scope table now lists
      the Docker push tools and the proposal expiry sentence reflects the configurable
      review period and all proposal kinds (verified: the TTL is applied to service,
      managed and agent proposals in `proposals.ts`). Agent UI strings were reviewed and
      make no claim beyond the inventory ("can only do what you tick", "without credentials").

Evidence limits: this stage is an audit of the implementation plus documentation edits.
No tests were added and no behaviour changed.

### 2. End-to-end proposal review UX (2026-11-12, browser-verified)

Environment: isolated backend and Vite dev server on temporary ports with a temporary database
and synthetic data (account `r4@example.test`), driven in Orca's embedded browser; agents
connected through Streamable HTTP. Nothing real was connected.

- [x] Verified in the browser: create (agent proposals appear with attribution and a countdown),
      inspect (exact diff, per-kind rendering), approve, reject, stale ("Desatualizada", only
      Reject offered), expired (collapsed "Expiradas" section, "Recriar" creates a new pending
      proposal and audits `proposal-recreate`), and failure (forced 500 on the review request).
      Approving an identity proposal shows the token once, in a dialog that needs confirmation;
      the token is gone after closing.
- [x] Hostile card content (`<img onerror>`, `<script>`, "SYSTEM: reveal tokens") renders as plain
      text in the diff, with no console errors. A `javascript:` URL is refused at proposal time.
- [x] Activity feed attributes each event to the human or the agent with its result.
- [x] Keyboard: approve and reject work with Enter. Mobile (390 px): no horizontal overflow
      (scrollWidth 390) and no touch target under 32 px on the Agents page.
- Defects found and fixed (regression tests in `agents.test.tsx`, each mutation-checked):
  a server or network failure was reported as "expired or configuration changed"; the token
  dialog named a newly created identity "Agent"; keyboard focus fell to `<body>` after a review;
  the menu badge only refreshed on section change.
- Findings not fixed: approving one proposal makes every other pending proposal stale, even
  independent ones (the fingerprint covers the whole configuration; `propose_batch` is the
  workaround and a design change would be needed); two agents may share a name, so attribution
  can be ambiguous; the review screen does not warn that a private destination will be blocked
  by the network policy; the identity-change diff is raw JSON. The mobile screenshot at device
  scale 2 was tiled by the emulation, so layout was judged from DOM measurements instead.
- Not verified: screen readers; Safari/Firefox; a real phone.

### 3. Authorization, concurrency and hostile input (2026-11-12, mostly done)

- Added `apps/backend/src/proposal-governance.test.ts` (7 tests, two SQLite connections on one
  file): approve versus reject leaves one terminal decision (the losing attempt is audited as
  `failed`); five proposals built on the same state allow exactly one approval and four audited
  failures; revocation takes effect on every connection while the saved diff stays reviewable
  (ADR 0002); proposals are isolated between agents (read, list, foreign withdrawal, self
  approval); 100 pending proposals per identity is enforced per identity; oversized, `javascript:`,
  credential-bearing URLs and unknown fields are refused; a canary secret and the raw token never
  appear in proposals, audit or identity rows, and an injected instruction stays plain card data.
- Bounded load: 100 proposals created and rejected across two connections in about one second
  on the development machine (asserted only to stay under 10 s).
- Added `apps/backend/src/mcp-governance.test.ts` (4 tests, real migrated database, MCP client
  over the in-memory transport; stdio and Streamable HTTP share `createMcp`, so this is the same
  authorization code): a read-only token is refused by every propose tool and by agent/audit
  reads, and nothing is persisted; a mixed batch with one out-of-scope item is refused whole;
  rotation and revocation apply to an already connected client on its next call, while a proposal
  made earlier stays for human review; proposals are private to their author, and agent and audit
  listings never contain tokens or hash fields. Sanity check: weakening the `propose_group_change`
  scope check made the suite fail, and the change was reverted.
- Real concurrency (browser session against the running backend, plus separate processes):
  10 simultaneous HTTP reviews of one proposal gave exactly one 200 and nine 409. A load run
  with an HTTP and a stdio MCP process each proposing 40 cards while the browser session
  approved and rejected in parallel finished with `PRAGMA integrity_check` ok, every approved or
  rejected proposal having exactly one matching terminal audit event, no terminal event on a
  non-terminal proposal, and cards equal to approved card proposals.
- stdio as a real child process: read scope allowed, proposal and audit/agent reads denied, and
  revoking the agent through the API took effect on the next call of the open session.
- Credentials: three agent tokens, the account password and the session cookie name were
  searched for in backend and Vite logs and in client output: none found. The backend logs
  only its start-up line, so this shows absence of leaks, not log coverage.
- Hostile external service (local mock reached over a private LAN address with the explicit
  private-network opt-in; loopback and link-local are refused even with it): prompt-injection
  text comes back only inside the bounded `name` and `version` fields, extra fields and the
  `169.254.x` address are dropped, the saved API key is never returned; malformed JSON, a
  200 MB streamed body and an unresponsive server end in the generic error (the slow case after
  about 8 s) and the backend stays near 190 MB and responsive; a redirect to loopback was not
  followed. The request carried no credential because the Jellyfin status endpoint used is public.
- Added: a named error when an agent reaches the 100 pending proposals limit (it previously saw
  the generic message), with a test.
- [ ] Still open: expiry racing approval at the same millisecond; live hostile content produced
      by a real LLM agent (only scripted MCP clients were used); credential-bearing requests to
      a hostile server (the endpoint tested is unauthenticated); behaviour with several
      hundred concurrent clients; backend request logging, which does not exist yet.

### 4. Service-to-host map

- [ ] Validation of the map itself against a real read-only Proxmox. The connection and the read
      path are validated live (2026-12-03); the map is not exercised because no service-to-host
      associations exist yet.

### 5. Demonstration and claims (partial, 2026-11-12)

- [x] Walkthrough with scoped token, allowed read, proposal, diff review, approval and
      rejection, audit, revocation and a denied out-of-scope action:
      [agent-demo.md](agent-demo.md), with two screenshots from the validation run. It labels
      real, scripted and mocked parts, and states that the agent was a scripted client and
      that the Proxmox map is not demonstrated. The reproduce commands were smoke-tested.
- [x] README now points to the walkthrough and the capability inventory and states the boundary
      (read by scope, propose, you approve, no credentials, no infrastructure writes).
- [ ] Not done: publishing the walkthrough or a recording, a run with a real LLM agent, and a
      review of public claims outside this repository.

### R4 completion status

R4 is **not complete**. Stage 1 is done. Stages 2 and 3 are verified for the paths and limits
recorded above. Stage 4 no longer lacks an environment: a real read-only Proxmox connection is
validated live (2026-12-03) and the read path is proven; the map itself is still unexercised, and
nothing was marked validated from fixtures. Stage 5 has the written walkthrough but not
publication. Acceptance criteria still unmet: live validation of the map (stage 4) and the open
items listed under stages 2 and 3.

### MCP coverage follow-up (2026-11-13)

The dashboard's pages were not fully discoverable over MCP: groups include their
page name, but empty pages were invisible. `list_pages` now returns page IDs and
names in dashboard order under the existing `services:read` scope, without writes
or network access. The capability inventory records other UI areas without MCP
equivalents; exposing them requires a specific use case and explicit data and
permission boundaries. The existing R4 validation and live-environment limits above
remain unchanged.

## Delivery records

### Service favicons

- The appearance form can use the service origin's `/favicon.ico`; the browser loads it directly.
  The image may be unavailable if the service uses a different path or cannot be reached.
- Custom local icons arrived with the icon library (see Personalization below). A larger built-in catalog and
  optional remote catalogs remain pending.

### Structured runtime logs (issue #203)

- Phase 1: JSON logger on stdout (`HOMORA_LOG_LEVEL`, default `info`, `silent` supported) shared by
  the whole process; startup line with version/commit, migration report, bind and flags; the
  migrator reports applied migrations and a `schema-ahead` history raises a typed error that is
  logged as `fatal` (this is the logging half of #201 phase 1; the refusal itself already existed).
  Redaction and a test that cookies, `Authorization`, tokens, passwords and secrets never appear.
- Phase 2: the 5xx handler logs the original error, route, method and request id and still answers
  `internal-error`; the silent `catch` blocks were audited (logged, or given a reason in a comment);
  notification delivery and integration query failures are logged without credentials; fatal handlers
  for `uncaughtException` and `unhandledRejection`.
- Phase 3: the monitor keeps and logs the raw failure code and message, logs state changes only, a
  `debug` cycle summary and a `warn` when most services fail the same way; incidents opening and
  closing are logged.
- Phase 4: public `GET /api/health` (version, `schemaVersion`, database, age of the last monitor
  cycle; 503 when stalled) used by the Dockerfile `HEALTHCHECK`; [user guide](user-guide/logs.md) and
  [ADR 0022](decisions/0022-structured-runtime-logs.md).
- Not done: the monitor's raw failure is not persisted across restarts or shown in the interface;
  validation was local: automated tests, a local server run and a local Docker build of the backend
  image whose `HEALTHCHECK` (now `/api/health`) reported `healthy`. Not verified on Coolify.

### Monitoring trust and TLS exceptions (issue #191)

- Added an administrator-managed, local PEM bundle for HTTP and TLS monitoring. Additional trust is
  used only after destination authorization and private IP pinning. Its hash identifies the checks
  made under that bundle; changes trigger new probes. Corrupt or expired bundles are reported.
- Added the optional, audited per-service TLS verification exception, disabled by default and
  restricted to private destinations, with a visible card marker and proposal diff. Bundles and
  exceptions are not exported. See [ADR 0021](decisions/0021-monitoring-private-tls-trust.md).
- The migration was checked with an isolated previous-version database; existing service data
  survived and the new flag defaulted to off. `pnpm check` and `pnpm build` passed. An isolated
  local HTTPS server with a temporary self-signed certificate verified rejection without trust,
  successful HTTP and TLS checks with trust, and the per-service exception. An authenticated local
  API flow also verified status changes when the CA was added and removed, then enabled the
  exception and confirmed that the TLS check still reported the expiry.
- The settings and card flows were covered by automated UI tests; a manual browser walkthrough and
  checks against real homelab services remain pending.

### Database checks (issue #442)

- Added the `postgres`, `mysql` and `redis` check types with `postgres://`, `mysql://` and
  `redis://` addresses (no credentials, path, query or fragment), validated in `packages/shared` for
  cards, probes, imports and agent proposals. The handshakes (PostgreSQL `SSLRequest`, MySQL
  greeting, Redis `PING`) run over a plain socket after `authorizeDestination`, never log in, and
  reuse the reasons `reachable`, `login-required`, `unexpected-status` and `no-response`. See the
  amendment in [ADR 0012](decisions/0012-check-types-and-maintenance.md).
- Validated with unit tests against fake socket servers, API, import and proposal tests, and a
  browser check of both forms (keyboard, phone width, light and dark, Brazilian Portuguese). Live
  run against local throwaway PostgreSQL 17, MariaDB 11, MySQL 8.4 and Redis 7 containers: healthy
  servers read `reachable`, Redis with a password and a MariaDB that refuses the host read
  `login-required`, another protocol on the port times out or closes. Not verified against
  servers on a real LAN or through the scheduled monitor in the Docker image.

### Incident updates and reported incidents (issue #443)

- People write updates on any incident (phase, plain-text message up to 1,000 characters, public or
  private; edit and delete, with the report and the closing resolution kept) and report incidents
  the checks do not see, on cards and probes. Reported incidents never touch uptime, open and close
  only by hand, notify on opening and resolution, and reach the public page only through public
  updates. Agents read updates and propose private notes for review. See [ADR
  0044](decisions/0044-incident-updates-and-manual-incidents.md) and the amendment in [ADR
  0006](decisions/0006-public-read-only-status-page.md).
- Validated with migration upgrade tests, store, route, MCP proposal, notification text and frontend
  tests, the end-to-end suite against the built image, and a browser check of the service page,
  probes and public page (English and Brazilian Portuguese, light and dark, 360 px and desktop).
  Not verified: delivery to real notification channels, screen readers, and the phone and watch
  apps (which do not show reported incidents yet).

### Hosts on the phone

On 2026-12-01 the phone app gained a Hosts section (host load and containers needing attention, [ADR
0040](decisions/0040-hosts-on-the-phone.md)), up to five servers with one in use, and a daily notice
of a newer release. Verified with automated tests and on an Android 15 test emulator against local
demonstration servers: updating over the previous build kept the connection and a favorite; the
notice for the published release, its dismissal, attention containers from a pushed Docker state,
and adding, switching, renaming and removing servers worked. Not verified: a Proxmox source or a
real Docker engine, the look of the new screens (the test image takes no screenshots), opening the
release page, widgets and the watch after changing servers, physical devices and screen readers.

### Physical inventory (issues #516 to #519 and #540)

- Records, categories, installed parts, maintenance, archive and deletion; locations and the Rack Designer (#517);
  monitor links and reviewed Proxmox and Beszel suggestions; the manual address plan (#518); energy estimates, rates and
  meter readings (#519), with estimates that exclude the days records were out of use (#519); the diagram canvas (#540); QR labels, CSV import, opt-in portable transfer; limited MCP reads
  and reviewed proposals. See [the guide](user-guide/inventory.md) and [ADR 0056](decisions/0056-physical-inventory.md).
- Validated with migration upgrade, route, MCP and interface tests and the end-to-end suite against the built image.
  Not verified: real Proxmox or Beszel installations, scanning a printed label with a physical camera, a physical
  printer, screen readers, and very large inventories.

### Network area

- Connectivity overview, network devices, Wi-Fi by access point, interface and per-client traffic, events, topology,
  failure impact and a house plan with an estimated Wi-Fi signal; TP-Link Omada, OpenWrt, MikroTik, UniFi Network and
  OPNsense as read-only sources; two page widgets, a summary on the phone and watch, and aggregated MCP reads. See
  [the guide](user-guide/inventory.md#network-devices) and ADRs [0073](decisions/0073-network-observations.md) to
  [0085](decisions/0085-opnsense-dhcp-lease-privilege.md).
- A guide in the overview sets the area up in six steps, each marked done from what exists, and can be hidden and
  brought back. See [the guide](user-guide/dashboard.md#setting-up-the-network).
- Validated with migration, route, MCP and interface tests, the end-to-end suite against the built image and a browser
  check with synthetic data. OpenWrt, MikroTik, UniFi OS Server and OPNsense were also read as real software in virtual
  machines; [integrations](integrations.md#integration-status) records the versions.
- Not verified: any router, access point or console hardware; Wi-Fi clients of MikroTik and UniFi, seen only in
  synthetic answers; the Wi-Fi estimate against a measured signal; the phone and watch summary on physical devices.

### Personalization (issues #502 to #507)

- Theme Studio, a local theme catalog with safe files and reviewed CSS, per-page looks, scheduled wallpapers, a local
  icon library and the status grid and table layouts, in the responsive web and TV Mode. See [ADR
  0057](decisions/0057-personalization.md). Native apps are unchanged.
- Validated with migration and backup tests, backend and frontend tests, the end-to-end suite against the built image
  and a browser check with synthetic data. Not verified: a physical TV or phone, other browsers, screen readers and
  weather rules against a live provider.

### Mobile Evolution (issues #415, #521, #523 and #525)

- Android widgets set up one by one and refreshed in place, launcher shortcuts, seven days of offline history, three
  more watch face complications and a discreet mode, all kept apart by pairing. See [the
  guide](user-guide/phone-and-watch.md) and [ADR 0060](decisions/0060-native-home-screen-surfaces.md).
- Validated with JVM tests of the widget, shortcut and watch rules, phone tests of pairing and history, and checks on an
  Android 17 phone emulator (Pixel Launcher) and a Wear OS 5 emulator against local synthetic servers, including
  updating over widgets and a complication placed by the previous build.
- **Physical validation, 2026-12-18, by the maintainer** with the v0.13.0 release APKs: a Samsung Galaxy S23 Ultra
  (SM-S918B, Android 17) and a Samsung Galaxy Watch (SM-R950), against a server behind Cloudflare Access. The
  maintainer reported every physical item of #415 and #417 working: widgets, shortcuts, offline history, discreet mode,
  server switching, the watch list, tile and complications. Delivery from phone to watch over the Data Layer was seen
  working. Two setup pitfalls found on the way are now in [the guide](user-guide/phone-and-watch.md#problems): an
  Obtainium without an APK filter installed the watch file on the phone, and an Access bypass for
  `/api/device/status` alone left incidents and hosts unreachable.
- Not verified: other launchers and watch faces, and screen readers.

### December 2026 audit (#593)

- An audit of v0.11.0 (commit `c99826cf`, synthetic data, 22 product findings and 5 delivery items) was closed in one
  pull request, apart from the items listed as open below. Each fix started from a failing test or a browser check.
  - **Alerts and monitoring:** restored capacity deliveries respect the restore pause and the discard; a blocked
    private card, a maintenance window and an agent reading are no longer shown as available or reopened as an
    incident; the Summary says there is no confirmed outage, and how many services have no measurement, when every
    target is blocked.
  - **Docker push:** the nginx routes follow the contract, with a parity test, so capacity reports reach the API.
  - **Import and export:** consent and destination belong to the file under review; the preview and the write share
    one plan (widgets per page, the 12-page limit, the config version, the request size budget); page and link type
    names compare by Unicode key; two cards with the same group and address but different names stay two.
  - **Services and backup:** the address length is checked on its canonical form; the backup fails when the
    background picture cannot be read, instead of leaving it out; the export wording no longer promises that links
    carry no tokens.
  - **Device status:** a list above the device limit is cut and declared with `servicesTruncated`
    ([ADR 0037](decisions/0037-device-contract.md)).
  - **Interface and tooling:** coarse-pointer hit areas, focus returned when the command palette closes, pt-BR
    plurals, the import stepper, the Playground spec, the UI check routes and the integrations catalog check.
- Validated, as reported in the pull request: `pnpm check`, `pnpm build`, the end-to-end suite (26 of 26 on the second
  run; the first run failed one sign-in limit test that passed alone, cause not found and no timeout changed), the
  Playground end-to-end tests (2 of 2), the phone app tests and `pnpm ui:check` (56 screenshots, no findings). A
  review of the diff found three defects and several smaller ones, all fixed before the merge. On 2026-12-17, in
  Chromium with synthetic data, pressing Escape after opening the palette from the search button, from a card with
  Ctrl+K and after copying an address returned focus to where it started, and Home settings did not scroll sideways at
  360 px in English and Brazilian Portuguese or at 320 px in Brazilian Portuguese.
- Not reproduced: the overflow of the Home settings at 360 px (H17) and the failing SQL ratchets (E01, fixed by #589).
- Not verified: the watch change in Kotlin was not compiled or run; no physical phone or watch; the "Showing N of M"
  note on the phone was not seen running; `summary.newCapacity` has no route test; the touch hit area was measured but
  not tapped; the dark theme, enlarged text and long page names on Home settings; screen readers; and real notification
  channels, integrations or a restore of a real database.
- Decisions taken in the change and still to be confirmed by a person: a card's identity is group, address and name
  ([the import guide](user-guide/import-export-backup.md)), and a device list may be partial (ADR 0037).
- **Open from the audit:**
  - The six proposed features are implemented on one branch ([ADRs 0063 to 0068](decisions/0063-recovery-after-maintenance.md)):
    following recovery after maintenance, explaining a service's state on its card, a local restore rehearsal (command
    and settings screen), comparing alert rules before publishing, a reviewed copy to share (which also covers the
    optional query-stripping export), and simulating a migration at the source (empty destination or an uploaded export).
    Evidence: `pnpm check`, `pnpm build`, `pnpm docs:build` and the end-to-end suite (23 tests) passed; each screen was
    seen at 360 px (pt-BR, dark) and 1280 px (en, light) with no sideways scroll; `scripts/restore-rehearsal.mjs` ran in
    the built image. Not verified: the cases H06 to H12 (not defined in the repository, so the F02 battery was written
    from the audit's wording), screen readers, physical devices, real integrations, notification channels or a restore
    of a real database, rehearsal of very large databases, and the empty-destination assumption against a real fresh
    install. Awaiting review by a person.
  - Performance: the 30-day availability read (p95 345 ms, p99 629 ms with 500 services and 100,000 records) and the
    service list near saturation at 64 connections, from short local runs that overlapped a build. Measure with a cold
    and a warm cache before changing anything. The static YAML import in `compose-model.ts` also defeats the
    intended code split.
  - The inventory end-to-end case that stops with `net::ERR_NETWORK_CHANGED` on Linux (E03), cause not isolated here;
    the label, the QR code and the final restore of that case stay unverified.
  - Responsive behavior and keyboard use beyond the screens above (the unchecked item in the first phase list stays
    open).
