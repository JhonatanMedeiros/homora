# Integrations: Direction for Homora

This document describes integration design, current capabilities and validation limits.
Proposed designs are identified as such; the implementation and tests are the ground truth.

## Built-in integration SDK coverage

An agent with `connections:propose` can request deletion of one unused connection through
`propose_connection_delete`. The human reviews its name, type and sanitized URL before approval;
approval deletes the connection and its encrypted credentials. Card and page widgets and service
host or resource links must be removed first. The operation is audited and never changes the
external service. If the proposal becomes stale, create a new one for review.

The following existing integrations use the same static SDK catalog for definitions, forms and
widgets. Declarative integrations use the shared manifest interpreter; code adapters, including Beszel, Coolify, Frigate, TP-Link Omada, Pi-hole, Proxmox and UniFi
Network, provide registered backend and presentation factories. Each has a contract test with mocked
transport and sanitized fixtures. This describes the implementation, not live-service validation.

| Integration       | Adapter      |
| ----------------- | ------------ |
| Jellyfin          | Manifest     |
| Home Assistant    | Manifest     |
| Uptime Kuma       | Manifest     |
| AdGuard Home      | Manifest     |
| Speedtest Tracker | Manifest     |
| Portainer         | Manifest     |
| NetBird           | Manifest     |
| Tailscale         | Manifest     |
| Cloudflare        | Manifest     |
| Healthchecks      | Manifest     |
| Coolify           | Code adapter |
| Proxmox           | Code adapter |
| Pi-hole v6        | Code adapter |
| TP-Link Omada     | Code adapter |
| Beszel            | Code adapter |
| Frigate           | Code adapter |
| MikroTik          | Code adapter |
| UniFi Network     | Code adapter |

Brand logos used by integrations and service cards live in `packages/icons`; they remain local
assets and keep their existing URLs. See [the adapter guide](adapters.md) for contribution steps
and the sections below for feature and live-validation limitations.

## Proposed Domain Model

- **Application / Service:** a shortcut with name, URL, and display options; operates
  independently of integrations, even when the target service or its API is offline.
- **Integration / Connection:** connection configuration to an external system, adapter kind,
  options, secret reference, and certificate policy. A single connection can power multiple widgets.
- **Widget:** a visual element on the dashboard referencing an integration connection and its capabilities.
- **Trusted Certificate:** a public PEM CA certificate obtained from a trusted channel with an
  explicit scope. A custom CA does not bypass hostname validation mismatches.
- **Observation:** query result, timestamp, error or staleness state, and cache TTL.

Adapters describe configuration schemas, capabilities, health check tests, and data fetching;
they encapsulate authentication and response parsing for each API. A shared network client
enforces limits and validates destinations. Authenticated requests execute solely on the backend;
secrets are never exposed to the frontend, MCP tools, or application logs. External data is untrusted.

## Evolution Sequence and Criteria

1. Extract Proxmox adapter while maintaining backwards compatibility; test migrations
   and preservation of existing tokens and CA certs.
2. Separate integration connections from widgets, allowing connection reuse while keeping
   shortcuts independent. Test creation, editing, deletion, and restart survival.
3. Implement shared network transport policy: authorized destinations, DNS and redirect
   validation, TLS, timeouts, payload limits, and cache with timestamp indicators; test
   isolated widget failures.
4. Generalize certificates and secrets with clear scopes; test backup, restore, rotation,
   and removal without credential leaks.
5. Add a second integration and validate shared contracts against real-world workflows.
   A basic HTTP health check validates simple transport and rendering, but does not replace
   verifying a second authenticated API.
6. Create an integrations catalog and configuration forms with field descriptions, permission
   requirements, and clear error diagnostics.
7. Evaluate Docker discovery, producing human-reviewable proposals under strict socket access.
   Third-party plugins and generic APIs remain deferred until trust and maintenance boundaries are proven.

### Status of Current Implementation

- Authenticated connections and widgets use separate database tables. The UI supports
  creating, querying, and removing multiple named widgets per connection, and linking each
  widget to a service card (`service_id`, null when only displayed on the Connections page;
  deleting a card unlinks the widget without destroying it). Data renders inside cards with
  loading, error, and invalid data indicators per widget. Per-widget custom config parameters
  do not exist yet. Queries utilize connection-level caching without dedicated per-widget caches;
  cards query each connection once per minute, even when multiple widgets share it.
- Proxmox is a regular named connection: several independent clusters or servers may be
  configured. A connection addresses one Proxmox API endpoint; its cluster inventory can
  include multiple nodes. Widgets report aggregate counts and resource usage, not individual
  node selection. The top bar can select a connection in Settings, independently of widgets.
- At backend startup, a legacy Proxmox configuration is copied into the encrypted
  connection store. An existing bridge row keeps its ID and widget references. This migration
  is automatic, transactional and recorded once, including when the connection is later deleted.
  A missing key or unreadable file does not stop startup; it is logged without secrets and
  retried on the next start. The old `.proxmox` file remains as a sensitive backup and the
  legacy HTTP routes no longer exist. Existing legacy connections retain private-network access, while
  new connections require explicit opt-in. The shared destination policy can reject destinations
  previously allowed by the legacy transport. Jellyfin, Home Assistant, Uptime Kuma, and
  AdGuard Home also have read-only adapters; Uptime Kuma has live validation (record below)
  and the other three remain unvalidated.
- Authenticated integrations enforce shared network policy and explicit private network
  authorization per connection. Shortcut monitoring shares the same destination policy;
  private network monitoring requires explicit per-service opt-in (disabled by default).
  LAN connections with the private-network opt-in and a pinned private CA are validated live
  for Proxmox VE and TP-Link Omada (record below).

Consult the [evolution plan](evolution.md)
and codebase for live status. Private network access is essential for homelabs and must
be explicitly authorized; discovery never grants permission to execute arbitrary commands,
probe arbitrary network addresses, or mutate infrastructure.

## Limitations and Risks

- [Inventory suggestions](user-guide/inventory.md#monitoring-and-suggestions) read Proxmox nodes and guests and Beszel
  systems on demand. They were validated with synthetic data only, not against a live Proxmox cluster or Beszel hub.
- Web session cookies do not protect the local stdio MCP server. Agent identity and permission boundaries remain active priorities.
- Connection secrets are encrypted in the database using a separate key file; a legacy `.proxmox` file may also contain old credentials. Protect the database, key and legacy file together.
- Caching does not prove real-time availability: UI must distinguish between last successful
  fetch, latest error, and stale data.
- Redirects, DNS rebinding, private ranges, and sensitive ports require SSRF policy enforced
  at connection time. Never grant unrestricted network access based on user- or agent-supplied URLs.
- APIs evolve: validate API versions, auth mechanisms, and response shapes before declaring
  production support. Mocked tests do not replace live validation against production servers.
- The Docker socket grants root-equivalent daemon control. Discovery is optional
  (`HOMORA_DOCKER_HOST`), restricted to container listing, and architected for a
  read-only unprivileged proxy (`compose.docker-discovery.yml`); Homora never mounts
  the raw socket directly. See log in [evolution.md](evolution.md).

## Connections guide

These connections perform read-only queries from the backend server. They have not been
verified against all server versions; verify successful setup and permissions in your own
environment. External data returned is untrusted input, not instructions for AI agents.

Query results are cached in memory for 30 seconds per connection. Manual refresh in the UI
forces an immediate update; the API also accepts `GET /api/connections/:id/data?refresh=true`.
The connection test button queries the external service directly and bypasses cache. Failures
are never cached as successful states.

Configure a name and URL for each connection, complete specific fields below, test the
connection, and save. Explicitly enable private network access if the destination resides
on an internal LAN address; without it the test fails with a "private network" reason (not a
generic "could not reach"). A connection suggested by an agent can propose it, and a private
IPv4 address checks it for you, but saving the form is still your consent. The destination must be reachable from the backend process:
`localhost` inside a container resolves to that container itself. Special IP ranges are
blocked by network policy. Redirects are not followed.

For private CAs, paste the public PEM CA certificate obtained from a trusted source.
Never supply private keys. TLS validation remains strictly active and the URL hostname
or IP must be covered by the certificate Subject Alternative Name (SAN). Authenticated
connections require HTTPS. The CA certificate is pinned to the connection and does not
grant trust to other endpoints.

### Proxmox VE

- Create a named connection with an HTTPS origin, API token ID and token secret. Enable
  private network access when needed and provide the public CA certificate when applicable.
- Save, then use **Test** on the connection. A single endpoint may return inventory across
  its cluster, subject to token permissions. Separate clusters require separate connections.
- Besides the aggregates, the same read of `/api2/json/cluster/resources` feeds the guest picker
  and the Host view (node and guest names, ids, state); no other endpoint is called.
  The UI does not yet filter individual nodes in the widget. Suggested hosts also read, with GET
  only, `/nodes/{node}/{lxc|qemu}/{vmid}/config` and, for running VMs,
  `/nodes/{node}/qemu/{vmid}/agent/network-get-interfaces`; the latter may be refused by a
  read-only token, which only removes that signal. Connections
  are read-only. Use least-privilege tokens and verify behavior against your own environment.
  Live validation (2026-12-03): the read path, a `PVEAuditor` token, a pinned private CA and the
  private-network opt-in were validated on Proxmox VE 9.3.1; failure paths remain open.

### Jellyfin

- Provide the HTTP or HTTPS base URL of the Jellyfin server (e.g. `https://jellyfin.example/jellyfin`).
- The adapter calls `GET /System/Info/Public` and returns server name and version. Does not
  require an API key; does not read library contents, user sessions, or playback metrics.
- Endpoint based on the [Jellyfin TypeScript SDK](https://typescript-sdk.jellyfin.org/);
  compatible versions pending verification on live servers.

### Home Assistant

- Provide an HTTPS origin, a Long-Lived Access Token, and a target entity ID (e.g. `sensor.temperature`).
  The query returns the state and last updated timestamp for that entity without modifying state.
- The entity must exist and the token should belong to a dedicated service account with minimal
  permissions. Do not share the token or use real secrets in documentation examples.
- Uses `GET /api/states/<entity_id>` per the [Home Assistant REST API](https://developers.home-assistant.io/docs/api/rest/).
  Version compatibility must be confirmed on real instances.
- The **Home Assistant entities** page widget can show up to 8 manually entered entity IDs from
  the selected connection. It makes one bounded GET per ID (at most 2 concurrent requests), caches
  for 15 seconds, and returns only `entity_id`, `state` and `last_updated`; attributes never leave
  the backend. A missing or failed entity is isolated in its row. The token still has whatever
  access its Home Assistant account grants: selecting IDs limits this widget's requests, not the
  token's authorization. The connection's existing single-entity field and widget remain unchanged.
- This widget is implemented with synthetic responses only. Validation against a real Home
  Assistant instance is pending.

### Uptime Kuma

- Provide an HTTP or HTTPS origin and the slug of a **published** status page (e.g. `homelab`).
  Only monitors included on this public status page are read; private monitors are not exposed.
- Reads `GET /api/status-page/heartbeat/<slug>` and `GET /api/status-page/<slug>` without an API key. The existing aggregate counts the latest heartbeat per entry. The status data also includes up to 50 published monitors with id, untrusted name, group and latest state. Missing heartbeats are `unknown`; the public data does not establish whether a monitor is paused. Duplicates use the first group. The list and aggregate can differ because their source sets differ. More than 50 distinct monitors fails with `integration-rows-limit`; either request failing prevents the observation, including the widget summary. This does not replace authenticated inventory or Prometheus metrics.
  Uptime Kuma caches status pages internally; empty results do not imply all systems are operational.
- Leverages the [documented internal API](https://github.com/louislam/uptime-kuma/wiki/Internal-API/6f150dae98532c8b4e2228990505e45cbd5d34e8),
  which is subject to upstream breaking changes. Validated live on 2.5.6 on 2026-12-03
  (record below); a future upstream change may still break it.

### AdGuard Home

- Provide an HTTPS origin, username, and password for the administrative dashboard.
  The adapter calls `GET /control/status` to read execution status, protection status, and version;
  it does not modify settings or query DNS statistics.
- Uses HTTP Basic Authentication. The account may have full administrative access: protect the
  password and use the most restricted user account your version supports. No dedicated read-only
  role or API key is currently assumed.
- Implemented against the [official OpenAPI specification](https://github.com/AdguardTeam/AdGuardHome/blob/master/openapi/openapi.yaml)
  tagging API version `0.107`. Does not guarantee compatibility with all product releases;
  validation on live instances is required.

## Additional API Research Notes

The sections below document upstream compatibility findings. Not all researched endpoints
are currently used by Homora; consult the guide above for active functionality.

### Uptime Kuma

- The [internal API wiki](https://github.com/louislam/uptime-kuma/wiki/Internal-API/6f150dae98532c8b4e2228990505e45cbd5d34e8)
  explicitly notes it is unsupported for external integrations and may introduce breaking
  changes. The web UI relies on Socket.IO; documentation also covers HTTP metric and status page endpoints.
- `GET /metrics` exports Prometheus metrics, including monitor status and ping response times.
  The [API Keys documentation](https://github.com/louislam/uptime-kuma/wiki/API-Keys/705b78e014714ef7fe108e90b80db51beac05db5)
  notes API key support starting in version 1.21.0, using Basic Auth with the key as password
  and an empty username. Creating an API key permanently modifies username/password fallback behavior.
  Keys can expire or be disabled.
- `GET /api/status-page/<slug>` provides data for published status pages, limited to that page's
  scope. The [status page wiki](https://github.com/louislam/uptime-kuma/wiki/Status-Page) indicates
  a default 5-minute cache.
- The internal API and API keys wikis describe password fallback behavior differently under
  certain edge cases. Confirm exact target version behavior before coding; do not assume
  a read-only API key exists. Also check if metrics are enabled, label formats, version support,
  payload limits, and what data subset should be exposed.

### AdGuard Home

- The [official OpenAPI specification](https://github.com/AdguardTeam/AdGuardHome/blob/master/openapi/openapi.yaml)
  identifies the API as `0.107`, base `/control`, with global Basic Auth. This defines the
  spec version, not universal compatibility across all releases. The API powers the admin UI.
- `GET /control/status` returns operational state and general settings; `GET /control/stats`
  returns query statistics. The [API changelog](https://github.com/AdguardTeam/AdGuardHome/blob/master/openapi/CHANGELOG.md)
  describes Basic Auth for protected web users and lists metrics like DNS queries and blocked domains.
  Statistics may be disabled on the server and must not be assumed to be zero without inspection.
- Basic Auth credentials must remain securely in the backend, protected in transit and at rest;
  they may carry full administrative privileges. Do not assume token-based or read-only account
  support without version-specific confirmation.
- The OpenAPI spec defines mutation operations; the initial adapter is strictly limited to approved
  read queries. Verify server versions, payload schemas, retention limits, rate limits, and
  behavior when statistics are disabled. Endpoints and fields must be verified in tests and
  against real installations before declaring compatibility.

## Reference integrations (issue #98)

Most integrations below are **implemented, unvalidated**: they pass the adapter contract harness
(`packages/integrations/src/adapter-contract.test.ts`) against fixtures that follow the vendor's published API
documentation or source, and have not been tried against a live service. Tailscale and Cloudflare are
validated live (record above), and Speedtest Tracker ran as real software with inserted results (below). The fixtures say which. Fill in the
[live validation template](adapters.md#live-validation-template) before calling another one validated.
All use the shared transport: GET only, destination policy, TLS validation, a 2 MB response cap, and
credentials sent only over HTTPS (a plain-HTTP address cannot be used with a token).

### Speedtest Tracker

- **Reads:** `GET /api/v1/results?filter[status]=completed&sort=-created_at&page[size]=1` with
  `Authorization: Bearer <token>` and `Accept: application/json`; shows the download, upload and ping
  of the newest **completed** test and the time it ran. A newer test that failed or is still running
  does not empty the widget; the history shows its state. Without `Accept`, the service answers a
  wrong token with a redirect to its login page instead of `401`. Source:
  [1.15.3 sources](https://github.com/alexjustesen/speedtest-tracker/tree/v1.15.3); the list accepts
  the status filter since 1.10.0.
- **History:** **Network → Internet** reads `GET /api/v1/results` with `page[size]=25`,
  `page[number]`, `sort=-created_at` and, for a period, `filter[start_at]`, when someone opens it.
  Nothing is stored in Homora. Only the identifier, status, time, download, upload, ping and jitter
  are read into the answer; the provider, server, result link and external IP address are not.
  The same **Read Results** ability is enough.
- **Times:** a completed result carries a zoned `data.timestamp`. A running or failed one has only
  `created_at`, written without a zone in the instance's `APP_TIMEZONE`, which Homora reads as UTC.
  With another `APP_TIMEZONE`, those two states are shown off by that offset. Speedtest Tracker needs
  `APP_TIMEZONE` only when the database is not in UTC; use `DISPLAY_TIMEZONE` for its own screens.
  The service compares `filter[start_at]` with those zoneless values, so Homora asks for 12 hours
  more and keeps only what really falls in the period.
- **A measured zero** is shown as zero. The service omits its formatted speed for it, and Homora
  writes it.
- **Least privilege:** create the token at `/admin/api-tokens` with only the **Read Results** ability
  (`results:read`).
- **Network:** your own instance; an HTTPS address is required. Use "allow private network" for a LAN
  address.
- **Validated on 2026-12-25 with real software, no hardware:** Speedtest Tracker 1.15.3 in a container
  without internet access, HTTPS with a private CA, results inserted by a script (no speed test was
  run): connection, widget, history and paging; running, failed and zero results; instances in UTC,
  America/Sao_Paulo and Asia/Tokyo; `403` for a token without the ability, `401` for a wrong one and
  `429` after the limit of 60 requests a minute. Not covered: versions before 1.15.3 (sources read
  only) and results produced by real tests.

### Portainer

- **Reads:** `GET /api/endpoints?excludeSnapshots=true` with the `X-API-Key` header; shows how many
  environments exist and how many are up (`Status` 1) or down (`Status` 2). Sources: [access tokens](https://docs.portainer.io/api/access)
  and the Portainer source annotations (`api/portainer.go`, `endpoint_list.go`), read 2026-11-12.
- **Least privilege:** the list is filtered by what the token's user may see. Create the token for a
  standard (non-administrator) user with access to only the environments to show.
- **Network:** your own instance; HTTPS is required for the token. The response is limited to 1 MB.
- **Live validation checklist:** the header name is accepted (`X-API-Key`); `Status` values on a stopped
  environment; behaviour with a very large number of environments (the count stops at 10,000 and is
  then reported as an invalid response).

### Healthchecks

- **Reads:** `GET /api/v3/checks/` with the `X-Api-Key` header; shows how many checks exist and how many
  are `up`, `grace` (late), `down`, `paused` or `new`. Source: [Healthchecks API](https://healthchecks.io/docs/api/),
  read 2026-11-15. Only the status of each check is read; names, tags and ping URLs are not shown.
- **Least privilege:** use the project's read-only API key (Project Settings, API Access). The
  documentation says it works with this endpoint and omits ping and management URLs from the response.
- **Network:** the hosted service (`https://healthchecks.io`) or your own instance; HTTPS is required for
  the key. The API asks clients to stay under 100 requests per minute; results are cached. The
  response is limited to 1 MB and the count stops at 10,000 checks (reported as an invalid response).
- **Jobs page widget:** a separate bounded read projects check name, status and last ping, sorted with problems first. It exposes names to the signed-in administrator; no ping URLs, tags or identifiers are projected. A successful check does not establish that a backup is restorable. Live validation remains pending.
- **Live validation checklist:** the read-only key is accepted; `status` values for a check that has
  never pinged and for a paused one; a project with many checks stays under 1 MB.

### NetBird

- **Reads:** `GET /api/peers` with `Authorization: Token <token>`; shows how many peers exist and how
  many report `connected`. Sources: [peers API](https://docs.netbird.io/api/resources/peers),
  [authentication](https://docs.netbird.io/api/guides/authentication) and the official OpenAPI file in
  the NetBird repository, read 2026-11-12.
- **Least privilege:** the documentation recommends service users for API calls and does not describe
  a read-only token. Use a service user with the lowest role that can list peers, and confirm that when
  validating.
- **Network:** NetBird Cloud is the public `https://api.netbird.io` (prefilled): an administrator must
  allow outbound HTTPS to it and no private-network option is needed. For a self-hosted server use its
  management address. The cloud API is rate limited (120 requests per minute); results are cached 30 seconds.
- **Live validation checklist:** the `Token` scheme is accepted; a service user with the lowest role can
  list peers; the response size with many peers stays under 2 MB.

### Tailscale

- **Reads:** `GET /api/v2/tailnet/{tailnet}/devices` with HTTP Basic (the API key as user name, empty
  password); shows how many devices exist, how many are connected to the control server and how many
  have an update available. Source: the official Go client ([tailscale-client-go-v2](https://github.com/tailscale/tailscale-client-go-v2),
  `devices.go`, `client.go`), read 2026-11-12. The public API reference pages did not render for the
  tool used, so field names and the auth scheme come from that source, not from the reference pages.
- **Least privilege:** create the narrowest access token the admin console offers for reading devices.
  The scope names were **not verified** here; check them when validating. API access tokens expire
  (the console limits them to 90 days).
- **Network:** `https://api.tailscale.com` is public (prefilled): an administrator must allow outbound
  HTTPS to it; no private-network option is needed. The default tailnet is `-`.
- **Live validation checklist:** Basic auth with an empty password is accepted for the token type you
  use; `connectedToControl` and `updateAvailable` are present in the default field set; the response
  size for a large tailnet stays under 2 MB.

### Cloudflare

- **Reads:** `GET /client/v4/zones?per_page=5` and `GET /client/v4/zones?status=active&per_page=5` with
  `Authorization: Bearer <API token>`; shows the number of zones and of active zones from
  `result_info.total_count` (only the first small page is transferred). Source: [List Zones](https://developers.cloudflare.com/api/resources/zones/methods/list/),
  read 2026-11-12.
- **Least privilege:** an API token with only **Zone > Zone > Read**. Do not use the Global API key.
- **Network:** `https://api.cloudflare.com` is public (prefilled): an administrator must allow outbound
  HTTPS to it; no private-network option is needed.
- **Live validation checklist:** both queries return `success: true`; the counts match the dashboard; a
  token without Zone Read is refused with the generic access message.

### Coolify

Read-only, with resource inventory, card links and reviewed discovery (issue #102). **Validated**
against a live instance (see the record at the end of this section) and re-checked on 2026-12-03
during sustained use; the items not covered there remain unvalidated.

- **Reads:** `GET /api/v1/resources` (applications and services; databases and other types are
  ignored) and `GET /api/v1/applications` (only the `fqdn` field, for addresses), with
  `Authorization: Bearer <token>`. If `/applications` is refused the inventory still loads, only
  without addresses. Services have no documented domain field, so a service card needs a URL typed
  by hand. `GET /services/{uuid}` is **never** called: it returns Compose content. Sources:
  [overview](https://coolify.io/docs/api/overview), [authorization](https://coolify.io/docs/api/authorization),
  [permissions](https://coolify.io/docs/api/permissions), [rate limits](https://coolify.io/docs/api/rate-limits),
  [list resources](https://coolify.io/docs/api/endpoints/resources/list-resources) and
  [list applications](https://coolify.io/docs/api/endpoints/applications/list-applications), read 2026-11-12.
  Fixtures are hand-written from those pages, not recorded from a live instance.
- **Set-up in Coolify:** on a self-hosted instance an administrator enables **API Access** in
  Settings, Advanced (Coolify Cloud already has it). Set **Allowed IPs** if you use that list (it must
  include the address Homora connects from). Select the team, then create a token in **Keys & Tokens,
  API Tokens** with **only `read`**, limited to the resources you want to show. Copy the full token
  (it contains a `|`) into the connection in Homora, with the address of the instance
  (`https://coolify.example`, or `https://app.coolify.io` for Cloud), then **Test connection**.
  The Coolify screens vary by version. Use one token per team and connection.
- **Least privilege:** only `read`. Never use `read:sensitive`, `write`, `deploy`, `delete` or `root`;
  Homora does not need them and does not collect secrets, environment variables, Compose or logs.
  A limited token works: the connection test and the summary use `/resources`, never the team
  endpoint (which answers 403 to a limited token). What you see depends on the token's scope.
- **What the widget shows:** counts of applications and services by state (running, degraded,
  stopped, unknown) and the time of the last update. Coolify's composite status (`running:healthy`)
  is normalized; anything unrecognized is **unknown**. A missing or unreadable answer is shown as
  unavailable, never as offline.
- **Inventory and links:** on the connection's **Resources** action you can search and filter the
  inventory, link a resource to an existing card (by connection and resource UUID, never by name) and
  see Coolify's state next to, and separate from, Homora's HTTP check. The inventory (names, UUIDs,
  addresses) is for authenticated sessions only: it is not on the public status page and not exposed
  through MCP. Coolify's list endpoints expose only a numeric environment id, so project and
  environment names are not shown.
- **Discovery with review:** select resources and review each proposed card (name, address among
  several domains or typed by hand, group, description, icon). Nothing is created until you confirm;
  a resource without an address needs a typed URL or is skipped; likely duplicates are flagged and can
  be linked to the existing card. Cards created this way never get private-network monitoring unless
  you tick it on that card. Later changes in Coolify (a renamed resource, a new domain, a removed
  resource) only mark the card **Needs review**: you can keep it, update the card yourself or remove the
  link. Cards are never changed or deleted automatically.
- **Network and TLS:** HTTPS is required for the token. Use "allow private network" for a LAN
  address. For a private CA paste its public PEM; validation stays on and redirects are not followed.
- **Limits and failures:** responses are capped (2 MB, 1000 resources), results are cached 30 seconds
  per connection and one connection failing never affects another. Coolify allows 200 requests per
  minute and blocks a client that causes 30 failed requests per minute (1, then 5, then 15 minutes,
  and it notifies the team). After a 401, 403 or 429 Homora therefore pauses automatic queries for that
  connection for the `Retry-After` time (at least 60 seconds, at most 15 minutes) and shows the same
  generic error; editing the connection clears the pause and **Test connection** always tries.
- **Troubleshooting:** "access denied" is 401 (token wrong, expired, paused or revoked, or its owner
  left the team) or 403 (API Access disabled, the address is not in Allowed IPs, or the token lacks
  `read` or access to the resource). "Try again later" is 429: wait, and fix the token first. An empty
  list with a limited token usually means the token's scope excludes the resources. "Connection
  failed": check the address, HTTPS and the private-network option from the Homora backend (inside a
  container `localhost` is the container itself).
- **Live validation record (2026-11-12, maintainer, Coolify v4.7.5, Homora branch of PR #115):**

  ```text
  Integration: Coolify     Service version: v4.7.5     Date: 2026-11-12
  Validated by: maintainer (manual run in a local development instance)
  - [x] Connection saved with a read-only credential (a `read`-only team token)
  - [x] Widget shows the expected values (6 resources, 6 running)
  - [x] Wrong credential gives a generic error (invalid token tried; pause behaved as designed)
  - [ ] Unreachable host gives a generic error (not tried)
  - [ ] Private or public destination policy behaved as documented (a LAN address was used; not
        otherwise exercised)
  - [x] No credential visible in the UI (not inspected in logs or API responses)
  Also seen working: inventory with addresses, applications without an address, several domains on
  one application (it appeared to work; the exact `fqdn` separator was not inspected), link and
  discovery review dialogs.
  Not covered: a token limited to selected resources (the token was the team token, believed to be
  unrestricted), a service without an address in detail, `/applications` with a token that lacks it,
  environments with several teams, and the 429 path against the real server.
  Notes / deviations: the review dialog's list did not scroll (fixed in 7a9d1a9).
  ```

  Still to confirm: the behavior of a **limited** token (the issue requires it to work without
  team-level permissions), and the `status` strings other than the running state.

### Skipped (follow-up issues)

TrueNAS was evaluated against the declarative format and the shared transport. It does not fit
without widening the transport, so it was not implemented (decision recorded in
[ADR 0009](decisions/0009-declarative-integration-adapters.md)).

- **TrueNAS:** the current API (25.04 and later) is JSON-RPC 2.0 over WebSocket, and the vendor
  deprecated the REST `/api/v2.0` API. WebSocket-only. Source: [TrueNAS API 25.04](https://api.truenas.com/v25.04/),
  read 2026-11-12.

### Beszel

**Implemented, unvalidated.** Code adapter (`packages/integrations/src/integrations/beszel`). The
current view comes from the systems list, not from `system_stats`. Login uses the host session
profile in [ADR 0018](decisions/0018-integration-session-auth.md); the adapter does not send the
password itself and does not retry a login. Issue
[#541](https://github.com/JhonatanMedeiros/homora/issues/541).

- **Reads:** `GET /api/collections/systems/records` with `fields=id,name,status,updated,info`, so host, port and the users relation are not requested. The envelope is PocketBase's (`page`, `perPage`, `totalItems`, `totalPages`, `items`). The requested page size is 200. Pages are followed until every system is read. A hub that answers with a smaller `perPage` is followed the same way. The read fails closed, with no partial counts, above 500 systems or 25 pages, or when the page counters disagree. Source: [Beszel REST API guide](https://beszel.dev/guide/rest-api) and the Beszel v0.21.2 source (`internal/site/src/lib/enums.ts`, `internal/entities/system/system.go`), read 2026-12-13. Beszel 0.21.0 embeds PocketBase 0.40.4; 0.21.2 embeds PocketBase 0.42.2.
- **Status:** `up`, `down`, `paused` and `pending`. `paused` stays paused and is never shown as up or down. Only `up` becomes **stale** when `updated` is missing or older than five minutes (`STALE_AFTER_MS`). Down, paused and pending keep their status regardless of age. Any other status string is **unknown**.
- **Metrics:** `info.cpu`, `info.mp` (memory percent) and `info.dp` (disk percent). When `mp` is absent, memory percent is `mem` used/total in bytes. `swap` and the deprecated gigabyte fields (`m`, `mu`, `mb`, `s`, `su`) are not used. Load average (`la`) is ignored.
- **Login:** `POST /api/collections/users/auth-with-password` with `{ identity, password }`. The account email is a public text field named `identity`. It is not a secret and it is not stored as `tokenId` (the issue draft reused `tokenId` for an email). The password is the only secret. Changing the email requires the password again. The host reads `token`, treats it as printable text (a JWT contains dots that a base64 token format would reject) and sends `Authorization: Bearer`. The default lifetime is 3600 seconds and a successful read refreshes it. PocketBase also accepts the raw token; Homora sends Bearer. This Bearer call has not been tried on a real hub.
- **Least privilege:** a dedicated user with the `readonly` role. Share each system with that user (`systems.users`). Leave `SHARE_ALL_SYSTEMS`, `MFA_OTP` and `DISABLE_PASSWORD_AUTH` off. Do not use an administrator: that role can expose agent tokens. An MFA login returns no `token`, so Homora reports the generic authentication failure. MFA is not a separate adapter state.
- **Rate limit:** Beszel 0.21.2 writes a PocketBase rule of 10 authentication attempts per 60 seconds per address. A maintainer's hub used a different rule (2 attempts per 3 seconds) and had rate limits disabled. That difference is recorded here and is not an acceptance criterion. The adapter adds no retry of its own. After rejected credentials Homora pauses that connection for 60 seconds. After HTTP 429 it pauses for at least 60 seconds, honors `Retry-After`, and caps the pause at 15 minutes. Session reuse and backoff are the host's ([ADR 0018](decisions/0018-integration-session-auth.md)).
- **Network and TLS:** the hub address must be HTTPS. Plain HTTP is rejected, including on a private network; this integration does not add an exception that would allow HTTP there. Reaching a LAN address still uses the connection's existing private-network opt-in. For a private or self-signed certificate, attach its public CA. TLS validation stays on. Redirects are not followed. Live TLS setup has not been checked.
- **What it shows:** the card shows counts for up, down, paused, pending and stale, and unknown when it is not zero. The page widget **Beszel systems** (`beszel-summary` in `@homora/widgets`; widget modules cannot import integrations, so its copy lives with the widget) shows the same counts and a compact list of systems that need attention: down, then stale, unknown and pending, at most 8, default 5. Up and paused systems are counted and left off that list. It is not one row per host.
- **Fixtures:** hand-written from the Beszel v0.21.2 source cited above. They are not a recording of a live hub. Names, ids and numbers are placeholders. No address, account or credential is included.
- **Live validation:** not done. No real hub was contacted.

```text
Integration: Beszel     Service version: (not checked)     Date: —
Validated by: —          Homora commit: —
- [ ] Connection saved with a least-privilege, read-only credential
- [ ] Widget shows the expected values
- [ ] Wrong credential gives a generic error
- [ ] Unreachable host gives a generic error
- [ ] Private or public destination policy behaved as documented
- [ ] No credential visible in the UI, logs or API responses
- [ ] Bearer token from auth-with-password is accepted on a real hub
- [ ] TLS validation with the hub certificate (or an attached CA) behaved as documented
Notes / deviations: contract tests and hand-written fixtures only.
```

### Frigate

**Implemented, unvalidated.** Code adapter (`packages/integrations/src/integrations/frigate`). It
reports camera availability and event counts, never images, snapshots, clips or thumbnails.

- **Login:** `POST /api/login` with `{ user, password }`. Frigate returns the JWT only as a cookie,
  which the host reads and sends back as `Authorization: Bearer`
  ([ADR 0071](decisions/0071-integration-session-cookie.md)). The cookie name defaults to
  `frigate_token`; set **Session cookie name** only if you changed `auth.cookie_name`. The session
  lasts for the cookie's `Max-Age`, at most 24 hours. After a rejected login Homora pauses that
  connection for 60 seconds, because Frigate can rate limit the login route.
- **Reads:** `GET /api/config` (only the camera names and `enabled`), `GET /api/stats` (frame rate,
  connection quality, reconnects and stalls) and `GET /api/events` for the last 24 hours with
  `include_thumbnails=0` (only the label and start time are used). Events are read in pages of 200,
  up to 1000; above that the counts are shown as a lower bound (`1000+`). Each response is limited
  to 2 MB and the adapter reads at most 64 cameras; beyond either limit the read fails.
- **Camera state:** disabled in the configuration is **disabled**. Otherwise at least 0.1 frames per
  second is **online** and less is **offline**, the same threshold Frigate uses for an unusable
  connection. A camera absent from the statistics is **unknown**.
- **Least privilege:** a dedicated user with the `viewer` role, never `admin`. A role limited to some
  cameras gets statistics and events for those only; the others show as unknown.
- **Network and TLS:** use the authenticated port (8971 by default), never port 5000. HTTPS is
  required. For Frigate's self-signed certificate, attach its CA; validation stays on. A LAN address
  needs the private-network opt-in.
- **What it shows:** the card shows cameras online, events and the three most frequent labels, total
  reconnects and stalls in the last hour when there are any, and up to eight cameras, problems first,
  each with its state or frame rate and connection quality. Long camera names are shortened.
- **Fixtures:** hand-written from the Frigate v0.18.4 source (`frigate/api/auth.py`,
  `frigate/api/app.py`, `frigate/api/event.py`, `frigate/stats/util.py`), read 2026-12-23. No live
  instance was contacted.

```text
Integration: Frigate    Service version: (not checked)     Date: —
Validated by: —          Homora commit: —
- [ ] Connection saved with a viewer user
- [ ] Bearer token taken from the login cookie is accepted on port 8971
- [ ] Widget shows the expected values, and a disabled camera is not offline
- [ ] An unplugged camera shows as offline
- [ ] Wrong credential gives a generic error
- [ ] Unreachable host gives a generic error
- [ ] TLS validation with an attached CA behaved as documented
- [ ] No credential visible in the UI, logs or API responses
Notes / deviations: contract tests and hand-written fixtures only.
```

## Integration status

| Integration       | Kind     | Status                                                                                              | Needs                                 |
| ----------------- | -------- | --------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Proxmox VE        | code     | Validated live on 9.3.1 (2026-12-03); optional node scope                                           | Read-only API token, HTTPS            |
| Jellyfin          | manifest | Implemented, unvalidated                                                                            | Public info endpoint, no credentials  |
| Home Assistant    | manifest | Implemented, unvalidated                                                                            | Long-lived token, HTTPS               |
| Uptime Kuma       | manifest | Validated live on 2.5.6 (2026-12-03)                                                                | A published status page               |
| AdGuard Home      | manifest | Implemented, unvalidated                                                                            | Basic auth user, HTTPS                |
| Speedtest Tracker | manifest | Validated with a virtual 1.15.3, inserted results (2026-12-25)                                      | Token with Read Results, HTTPS        |
| Portainer         | manifest | Implemented, unvalidated                                                                            | Access token, HTTPS                   |
| NetBird           | manifest | Implemented, unvalidated                                                                            | Personal access token, HTTPS          |
| Tailscale         | manifest | Validated live (API, 2026-12-03)                                                                    | API access token, HTTPS               |
| Cloudflare        | manifest | Validated live (API, 2026-12-03)                                                                    | Token with Zone Read, HTTPS           |
| Healthchecks      | manifest | Implemented, unvalidated                                                                            | Read-only project API key, HTTPS      |
| Coolify           | code     | Validated live on v4.7.5 (inventory, links, discovery; 2026-12-03)                                  | Token with `read` only, HTTPS         |
| Pi-hole v6        | code     | Partially validated (user reports it works)                                                         | Application password, HTTPS           |
| TP-Link Omada     | code     | Validated live on 6.3, one gateway-only site (2026-12-03); virtual 6.4 without devices (2026-12-25) | Client credential, Viewer role, HTTPS |
| Beszel            | code     | Implemented, unvalidated                                                                            | Readonly user, HTTPS                  |
| Frigate           | code     | Implemented, unvalidated                                                                            | Viewer user, HTTPS                    |
| OpenWrt           | code     | Validated with a virtual 25.12.7 router (2026-12-25); not on hardware                               | Read-only rpcd login, HTTPS           |
| MikroTik          | code     | Validated on virtual CHR 7.25.3, no hardware (2026-12-26); 7.24.8 image not booted                  | Group `read,api,rest-api`, HTTPS      |
| UniFi Network     | code     | Virtual OS Server 6.0.24, Network 10.6.109, no devices (2026-12-26); not on hardware                | Local API key, HTTPS                  |
| OPNsense          | code     | Validated with a virtual 26.7 firewall (2026-12-26); not on hardware                                | API key and secret, HTTPS             |
| TrueNAS           | —        | Skipped (see above)                                                                                 | —                                     |

"Unvalidated" means no one has tried it against a live service yet. Adding one is documented in
[adapters](adapters.md); the manifest vocabulary and its limits are in
[ADR 0009](decisions/0009-declarative-integration-adapters.md).

### Live validation record (2026-12-03, sustained production use)

Six integrations ran against real services in a production instance for 21 days. What was observed
is recorded here; checklist items that were not exercised stay open.

```text
Integrations: Proxmox VE, Uptime Kuma, Coolify, Cloudflare, Tailscale, TP-Link Omada
Service versions: Proxmox VE 9.3.1, Uptime Kuma 2.5.6, Coolify v4.7.5, Omada Controller 6.3,
                  Cloudflare API, Tailscale API
Date: 2026-12-03      Validated by: maintainer      Homora commit: 3412da47 (v0.9.0)
- [x] Connection saved with a read-only credential (the Proxmox token has the PVEAuditor role on
      the whole cluster, checked on the server; the Coolify, Cloudflare and Tailscale connections
      use tokens documented as read-only, although the token scopes were not inspected; Omada uses
      a Viewer client credential; Uptime Kuma reads a published status page and needs no credential)
- [x] Widget shows the expected values (Proxmox: 13/23 containers, CPU 5%, memory 52%, disk 23%;
      Uptime Kuma: 12 published monitors read; Coolify: 7 resources, 5 running, 2 stopped;
      Cloudflare: 1 zone, 1 active; Tailscale: 2 devices, 2 online; Omada: 15 clients, 1 gateway,
      0 unresolved alerts in 24 h)
- [ ] Wrong credential gives a generic error (not exercised)
- [ ] Unreachable host gives a generic error (not exercised)
- [x] Private or public destination policy behaved as documented (LAN origins required the
      private-network opt-in and a pinned CA; the public APIs were reached over HTTPS only)
- [ ] No credential visible in the UI, logs or API responses (the API and MCP listings return only
      presence flags; server logs and the browser UI were not inspected for this record)
Open: the two failure paths above; node-scoped Proxmox widgets; Omada sites with access points or
switches; a Coolify token limited to selected resources.
```

### Proxmox node selection

By default Proxmox widgets and the top bar show cluster totals. Edit a saved Proxmox connection and
choose a **Node** (listed from the connection's inventory) to scope VMs, containers and CPU, memory and
disk to that node. If the node disappears or is offline, the widget and the top bar say so; they never
fall back to cluster totals. The node name is stored with the connection and is never part of the
public status page. Choose "Whole cluster" to clear it.

### Pi-hole v6

**Partially validated:** on 2026-11-13 a user reported testing the integration successfully.
The service version, environment and individual checks were not provided. The adapter logs in with an application
password and reads `GET /api/stats/summary` for total DNS queries, blocked queries, percentage and
number of domains in gravity. It also reads `GET /api/dns/blocking` for protection state; a
failed or unrecognized response is shown as unknown. The fixture follows the [Pi-hole FTL OpenAPI specification](https://github.com/pi-hole/FTL/blob/master/src/api/docs/content/specs/stats.yaml);
it is hand-written, not recorded from a live server. The query window follows the instance's
in-memory statistics and must be verified against the target version.

1. On Pi-hole v6, create an application password in the web interface's API settings. Leave
   `webserver.api.app_sudo` disabled; the API can still grant more access than the widget needs,
   so protect this password. Pi-hole v5 and passwordless instances are not supported.
2. In Homora, add a Pi-hole connection with its HTTPS origin and application password. For a LAN
   address explicitly allow the private network. Pi-hole must present a trusted certificate for
   that address; a private CA may be supplied in the connection. Attach the widget to a card.
3. Test the connection. Authentication errors and unreachable services return generic errors;
   automatic retries pause for at least 60 seconds after a failed summary or initial login. An explicit connection test
   bypasses the pause; editing the connection clears it.

The password remains encrypted in the vault. The host sends it only in the fixed `POST /api/auth`
body and sends the session in `X-FTL-SID` over HTTPS. Sessions are kept in memory per connection,
reused and renewed on expiry or once after a 401. Concurrent logins are deduplicated. They are
removed locally on edits and deletion, but not explicitly logged out remotely; Pi-hole expires them.
Pi-hole limits concurrent sessions. There are no integration write operations. See
[ADR 0018](decisions/0018-integration-session-auth.md) and the [official authentication documentation](https://docs.pi-hole.net/api/auth/).

Live validation still needs to cover the app password with `app_sudo` off, real v6 payloads and
counts, expired credentials, session limits, private destination policy, certificate validation,
and absence of secrets in logs and responses. The user report does not establish which of these
checks were performed; a detailed validation record is still pending.

### TP-Link Omada Controller

**The summary was validated live on a 6.3 Controller (record below); individual clients were not.**
The integration is a read-only summary of one site: clients, devices and unresolved alerts from the
last 24 hours, plus an [optional list of individual clients](#individual-clients-and-access-points)
that is off by default. It is built from the vendor's
Open API and from API-only tests a user reported on software Controllers **5.15.24.19** and
**6.3.0.111** with a Viewer Client credential. The live record covers a one-site installation with a
single gateway; access points, switches, disabled client history and failure paths were not
exercised there. Fixtures are hand-written from the captured 6.2.10 specification, plus replies
recorded from the virtual Controller described below.

**Virtual Controller, 2026-12-25 (software only, no network hardware).** The official 6.4.0.53 Linux
installer ran in an isolated container with a local account, a private-CA certificate, one site with
no device and no client, and a Client credential with the Viewer role:

- the sites, devices, clients and alerts reads succeeded with that role; `clientStat` was present with
  zeros;
- both history switches are **off on a new install**. Settings → History Data Retention → _Data Trend
  Retention_ turns on `clientStatEnable` only; that interface has no control for `clientsDataEnable`,
  so Homora sees a mixed, _unknown_ state. Whether the counts are right with the switches off could not
  be checked without clients;
- a token no longer accepted answered `-44112` in every case tried (changed role, changed site
  privilege, deleted application, Controller restart), never `-44113`;
- a wrong secret answered `-44106`, a site without privilege `-1505`, a write `-1007`;
- no rate limit appeared (1,500 reads in 3 seconds and 200 logins), so `-7132` is covered by tests
  only.

Not covered: access points, switches, gateways, clients, alerts with entries and other versions.

**Compatibility, from evidence only**

| Behavior                                | 5.15.24.19                       | 6.3.0.111                                       | Used by Homora |
| --------------------------------------- | -------------------------------- | ----------------------------------------------- | -------------- |
| Client-credentials token, `AccessToken` | Works (user report)              | Works (user report)                             | Yes            |
| `GET /sites`, `/devices`, `/clients`    | Works with `page` and `pageSize` | Works with `page` and `pageSize`                | Yes            |
| `clientStat` total, wired, wireless     | Present (nonzero not compared)   | Stable across page sizes 1 and 50               | Yes            |
| `GET /logs/alerts` + `filters.resolved` | Works                            | Works; `totalRows` stable across page sizes     | Yes            |
| `GET /dashboard/current-client-num`     | 404                              | Works                                           | No             |
| `GET /controller/client/history-enable` | Not tested                       | Reported `clientStatEnable`/`clientsDataEnable` | Yes, optional  |
| v2 clients and `.../stat/{mac}/hourly`  | 404                              | GET returns 405 (documented POST)               | No (blocked)   |
| API key (`Bearer`)                      | Not assumed                      | Not available/tested                            | No             |

Homora does not parse or compare Controller versions: `apiVer` does not prove endpoint support, and
no pre-login version read exists. An unsupported Controller shows up as failed sections or, when
every section fails, as a failed connection with a generic error. Other versions are untested.

**What each value means**

- **Clients** come from `clientStat` of `GET /clients?page=1&pageSize=1`. Total, wired and Wi-Fi are
  site-wide in the tested environment; that is not a universal guarantee and was not compared with
  the Controller interface. The summary reads and keeps no individual client, name, MAC or address.
- A site answered without `clientStat` shows its clients as `—` (not reported), never zero.
- **Client history.** On 6.3.0.111 the counts were zero until the Controller's client history and
  statistics collection was enabled. Homora reads `GET /controller/client/history-enable`:
  both switches on is _enabled_ (zero is a real zero), both off is _disabled_ (clients show `—` and
  "off in Controller"), and anything else (an unreadable, forbidden or missing endpoint, or mixed
  switches) is _unknown_. With an unknown state a zero is withheld (`—`, "status unknown") because
  it cannot be interpreted, while a positive count is shown: a positive aggregate can only come
  from data being collected. This last rule is a design judgment, not verified behavior. Active, known,
  per-device and time-window client populations are never substituted.
- **Traffic per client** uses `trafficDown`, `trafficUp` and `uptime` of the client list already read
  with individual consent. TP-Link documents them from 6.2.0; earlier versions and the Pro
  Controllers publish no such fields, and Homora then says the source reports no counter. The
  documentation does not say over which window they accumulate, so Homora only uses the difference
  between two readings of one association. Not verified on a Controller.
- **Devices** are read 50 per page, at most 20 pages (1,000 devices), at most four requests in
  flight and 2 MB per response. They are grouped by the documented `type` values `ap`, `switch` and
  `gateway`; only a gateway was seen live, so access-point and switch mappings follow the
  documentation. Other types (for example an OLT) count as _other devices_. Documented status `1`
  is connected; `0` disconnected, `2` pending, `3` heartbeat missed and `4` isolated are kept apart,
  and any other value is _unknown_ and never counted as connected. `detailStatus` is not used. The
  widget shows connected/total. A list over the ceiling, a duplicate, a changing total or a short page
  makes the section `—` ("incomplete" for the ceiling); no partial total is shown.
- **Alerts** use `filters.resolved=false` and an explicit rolling window of 24 hours, with
  millisecond `timeStart`/`timeEnd` as in the API reference. The filtered `totalRows` is used;
  `alertLogStat` is ignored because the observed aggregate held both resolved and unresolved counts.
  If an alert comes back resolved or with a millisecond timestamp outside the window, the count is
  shown as `—` instead. The window length is part of the label. No alert text is read or stored.

**Setup**

1. In the Controller, create an Open API application of type _Client_ with the **Viewer** role,
   limited to the site you want (Settings, Platform Integration, Open API; on 6.4 the _Client_ mode
   offers the roles Admin, Super Admin and Viewer). Note the Omada ID, Client
   ID and Client secret. The Viewer role is enough for the sites list and the reads above; API access
   to the documentation pages was not available with this token.
2. Find the Site ID (for example from the Open API documentation or a site list call). The
   first version requires it manually: there is no site picker, and Homora does not auto-fill IDs.
3. In Homora, add an _TP-Link Omada_ connection with the HTTPS address, Omada ID, Site ID, Client
   ID and secret. LAN addresses need the private-network option. Both IDs are used in request paths
   and accept only letters and digits (8 to 64).
4. **Certificate and name.** TLS chain _and hostname_ verification stay on. A private CA can be
   pasted in the connection. The address must be a **name that resolves inside the Homora backend
   container and appears in the certificate's SAN**; an IP address fails when the certificate has
   only DNS names. The certificate a software Controller creates for itself (seen on 6.4.0.53) is not
   a CA certificate, and Homora refuses it as one (_Invalid CA certificate_): install on the Controller
   a certificate issued by your own CA, or by a public one. For a private CA, attach the CA certificate
   (PEM) to the connection: it is used for the token request and for every read. Without it, or with the wrong
   one, the connection fails with a certificate error that asks for the CA. If the name only
   resolves on your LAN, map it inside the backend container with `compose.extra-hosts.yml`
   (`HOMORA_EXTRA_HOST=name:address docker compose -f compose.yml -f compose.extra-hosts.yml up -d`),
   or add an authorized DNS entry. There is no bypass.
5. Test the connection. The first read confirms the site is in the credential's accessible site
   list (read completely, up to 20 pages of 50, never guessed).

**Behavior and limits**

- Authentication: `POST /openapi/authorize/token?grant_type=client_credentials`, fixed by the
  registration ([ADR 0028](decisions/0028-session-auth-client-credentials.md)); the token lives in
  memory per connection, is renewed on expiry, or once when a read answers `401`, `-44112` or
  `-44113`, and the refresh token is discarded. `errorCode` is checked on HTTP 200 as well: `-44106`,
  `-44112` and `-44113` that remain after that retry are shown as rejected credentials (automatic reads
  then pause 60 seconds); `429`, which honors `Retry-After`, and `-7132` are rate limits, on the login
  and on reads.
- Partial results. After login and the site check succeed, clients, devices and alerts fail
  independently and appear as `—`. Credential, certificate, rate-limit and site errors fail the
  whole connection. If every section fails the observation fails and is not cached.
- Freshness. An observation is cached for 30 seconds in the backend, including an intentional partial
  one. Page widgets keep their previous data after a whole-request failure; cards show an error.
  There are no per-section stale values and no timestamps for partial data.
- Translations are in English and Brazilian Portuguese; the widget has six values (clients, Wi-Fi/wired,
  access points, switches, gateways, alerts) plus short notes when something is unknown or unclassified.
- Not implemented: **historical CPU, memory and traffic** (blocked on a separately designed and
  reviewed read-only POST capability; the documented endpoints are POST per device, and the tested GET
  and hourly paths returned 405 and 404), API-key mode, version and site-name display, `dashboard`
  endpoints, and any write.

#### Individual clients and access points

Off by default. It is turned on per connection in **Network → Devices**, and editing the connection
turns it off ([ADR 0075](decisions/0075-network-client-collection.md)). Nothing below is requested
before that. **Never run against a Controller with clients:** on the virtual 6.4.0.53, with an empty
site, consent, collection and screens worked. Client rows are built from TP-Link's published schema
and tested with hand-written synthetic data.

While it is on, about once a minute Homora reads:

- `GET /openapi/v1/{omadacId}/sites/{siteId}/clients?page=N&pageSize=100`, at most 10 pages, one at
  a time;
- `GET .../sites/{siteId}/devices`, for the names and states of the access points (the same bounded
  read as the summary);
- `GET /controller/client/history-enable`, only when the client list is empty.

**Published versions** of the client list
([TP-Link API documentation](https://omada-northbound-docs.tplinkcloud.com/models/software/6.3.0/network/getGridActiveClients),
`getGridActiveClients`, read on 2026-12-24). The permission names are those the documentation states;
it asks for one of the two.

| Controller and version               | Response fields | `pageSize` | Stated permission                                             |
| ------------------------------------ | --------------- | ---------- | ------------------------------------------------------------- |
| OC200/OC300 5.13.0                   | Not published   | 1–100      | `CLIENTS_READ`, `DEVICES_READ`                                |
| OC200/OC300 5.14.0                   | Published       | 1–100      | `CLIENTS_READ`, `DEVICES_READ`                                |
| OC200/OC300 5.14.20 to 5.15.8        | Published       | 1–1000     | `CLIENTS_READ`, `DEVICES_READ`                                |
| OC200/OC300 5.15.20 to 6.3.0         | Published       | 1–1000     | Site Clients Manager View Only, Site Device Manager View Only |
| Software 6.2.0 to 6.3.0, cloud 6.3.0 | Published       | 1–1000     | Site Clients Manager View Only, Site Device Manager View Only |
| Software 6.4.0 and 6.5.0, OC 6.4.0   | Published       | 1–1000     | Site Clients Page View Only, Site Devices Page View Only      |
| Pro 1.3.0                            | Not published   | Unstated   | None stated                                                   |
| Pro 1.9.x                            | Published       | 1–100      | Site Clients Manager View Only, Site Device Manager View Only |
| Pro 1.10.26                          | Published       | 1–1000     | Site Clients Manager View Only, Site Device Manager View Only |

**Fields used**, all optional to Homora. A missing or out-of-range value is left empty.

| Field              | Meaning in the published schema              | Shown as                              |
| ------------------ | -------------------------------------------- | ------------------------------------- |
| `mac`              | Client MAC address                           | Identity; a row without it is skipped |
| `name`, `hostName` | Alias; host or device name                   | Name (a MAC is not a name)            |
| `ip`               | Client IP address                            | Address                               |
| `active`           | Whether the client is online                 | Connected; absent is not counted      |
| `wireless`         | `true` when connected to an access point     | Wired or Wi-Fi                        |
| `apMac`, `apName`  | Access point, for wireless clients           | Access point                          |
| `radioId`          | 0: 2.4 GHz, 1: 5 GHz-1, 2: 5 GHz-2, 3: 6 GHz | Band (both 5 GHz radios as 5)         |
| `rssi`             | Signal strength in dBm                       | Signal                                |
| `signalLevel`      | Signal strength in percent                   | Signal                                |

From the device list, `mac`, `name`, `type` (`ap`) and `status` are used. The list also publishes
SSID, channel, traffic, uptime and switch or gateway attachment; Homora does not read them.

**Coverage.** The screens name each gap: more than 1,000 clients, a page that failed or answered for
another page number, a list that changed while it was read (including repeated clients and pages that
do not add up to the announced total), unreadable rows, rows without `active`, an access point list
that failed, an empty list while client history is off or unknown, and more than 500 unlinked
readings. A first page that fails keeps the previous reading with its own time and shows one of:
credential rejected, request refused (HTTP 403 or a non-zero `errorCode`), certificate, rate limit, site or unavailable.
A reading older than two minutes is marked out of date. A client missing from a reading is not
reported as moved or disconnected.

**Not verified**, and to be checked on a real Controller:

- whether the **Viewer** role carries the permissions above, on each version. On the virtual 6.4.0.53
  it listed an empty site's clients and devices. If the list is refused, the screen says so and the
  summary keeps working;
- whether the list holds only connected clients, and what it returns with client history off and
  clients present;
- the `errorCode` for a missing page permission;
- 5.13.0 and Pro 1.3.0, which publish no response fields;
- anything that only the Controller's own online documentation states. The parser tolerates absent
  fields, and nothing was taken from it.

**Live validation record (2026-12-03)**

```text
Integration: TP-Link Omada   Service version: 6.3 (Controller)   Date: 2026-12-03
Validated by: maintainer     Homora commit: 3412da47 (v0.9.0)
- [x] Connection saved with a Viewer Client credential limited to one site
- [x] Widget rendered the expected sections (clients, devices by type and state, alerts in 24 h):
      15 clients, all wired; 1 gateway; 0 unresolved alerts
- [ ] Client history disabled shows "off in Controller", enabled shows counts (only enabled seen)
- [ ] Wrong credential gives a generic error and pauses reads; token renewal after expiry works
- [ ] Wrong CA and a name missing from the SAN fail without a bypass
- [ ] Access points and switches seen in a site that has them (the validated site has none)
- [ ] No credential, ID, MAC, serial, SSID or client name in the UI, logs or API responses
Notes / deviations: the values were read from the widget and the integration status, not compared
side by side with the Controller interface. Client history was enabled. The Controller name resolves
from the backend and the private CA is attached to the connection.
```

Sources: [Omada Open API access guide](https://support.omadanetworks.com/sg/document/139218/),
[API documentation by version](https://omada-northbound-docs.tplinkcloud.com/),
[Open API reference](https://use1-omada-northbound.tplinkcloud.com/doc.html) and the
[captured 6.2.10 specification](https://github.com/dfla-me/omada-mcp/tree/main/docs/openapi).

### OpenWrt

**Validated with a virtual router, not on hardware.** A read-only source for one OpenWrt router or access
point over **ubus** through its own web server (`POST /ubus` on HTTPS). Homora needs no SSH, never
scans the network and changes nothing on the router. It was built from the sources that OpenWrt
25.12.7 is made of, and on 2026-12-25 it was run against the official 25.12.7 x86/64 image in QEMU
with simulated radios (`mac80211_hwsim`), two Wi-Fi stations and one wired client, using the read-only
login below.

**Version matrix**

| OpenWrt                   | State                                                                                                          |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 25.12.7                   | Validated with a virtual x86/64 router (2026-12-25). **Not run on hardware.**                                  |
| Later 25.12 releases      | Expected to work; not checked.                                                                                 |
| 25.12.0 to 25.12.6        | **Do not use.** Their `/ubus` answers `list` without a login ([GHSA-788h-w5m4-j5xv][ubus-ghsa]).               |
| 24.10 and older           | Not checked. The advisory does not say that 24.10 received the fix, so treat it as affected until you confirm. |
| Snapshots from 2026-11-06 | The advisory lists them as fixed; not checked.                                                                 |

[ubus-ghsa]: https://github.com/openwrt/uhttpd/security/advisories/GHSA-788h-w5m4-j5xv

**What is read**

Homora can send these calls and no others ([ADR 0076](decisions/0076-ubus-read-transport.md)).

| Call                     | Used for                                                | Needs             | Without consent |
| ------------------------ | ------------------------------------------------------- | ----------------- | --------------- |
| `system board`           | Release version                                         | —                 | Yes             |
| `system info`            | Router uptime, to detect a restart                      | —                 | Yes             |
| `network.interface dump` | Logical interfaces, up or down, their device and uptime | —                 | Yes             |
| `network.device status`  | Bytes received and sent per device                      | —                 | Yes             |
| `iwinfo devices`         | How many wireless interfaces exist                      | `rpcd-mod-iwinfo` | Yes             |
| `iwinfo info`            | Access point mode, network name and frequency           | `rpcd-mod-iwinfo` | No              |
| `iwinfo assoclist`       | Wireless stations: MAC address and signal in dBm        | `rpcd-mod-iwinfo` | No              |
| `luci-rpc getDHCPLeases` | Address leases: MAC address, host name and address      | `rpcd-mod-luci`   | No              |
| `luci-rpc getBoardJSON`  | Names of the ports the system declares (optional)       | `rpcd-mod-luci`   | Yes             |

- **The summary** names no client. Interface addresses, routes, neighbours, the router's host name
  and model are in the router's answers and are discarded.
- **Router ports** ([guide](user-guide/inventory.md#network-devices)) are the names that `board.json` declares under
  `lan` and `wan`, confirmed by `network.device status`: bridges, VLANs, radios, tunnels, the CPU interface of a DSA
  switch and cellular uplinks are left out. Link is `up` and `carrier`, and speed is shown only with link. WAN is the
  port under a default route and LAN the one under the `lan` interface, from `network.interface dump`. Of `board.json`
  only the port names are kept: its hardware addresses and model are discarded, as are the addresses in the other two
  answers. On x86 it usually declares only `eth0` and `eth1`, so extra cards are not listed. A `swconfig` switch is
  reported as such, with no ports. Up to 32 ports.
- **Counters are totals since the interface or router started**, in bytes, never a speed. Logical
  interfaces that share a device (often `wan` and `wan6`) show the same counter: do not add them.
- **Traffic history** is off until a person turns it on in **Network → Traffic**. Homora then reads
  the counters once a minute and stores what each device moved between two comparable readings.
  Stations also report their own byte counters, used for the top consumers only with individual
  consent. See [traffic](user-guide/inventory.md#traffic).
- **Individual clients** are off by default and collected only with
  [consent for the connection](user-guide/inventory.md#network-devices). A station associated and
  authorized is _connected_. **A DHCP lease is not presence**: a lease with no station is kept as
  "listed, not seen connected". These reads cannot tell which wired devices are connected, so the
  wired count is unknown, never zero.
- A call that is refused or missing shows as `—` and is named in the summary. Without
  `rpcd-mod-luci` the clients have no names or addresses. When nothing can be read, the connection
  fails; the server log says whether the access list refused the reads or the router does not have
  them, and with individual collection on, the Network screens say it too.
- Limits: 16 wireless interfaces, 1,024 stations, 2,000 leases per family, 64 logical interfaces and
  1 MB per answer. Passing a limit shows as an incomplete reading or an unread section.

**Set up the router**

These steps are done by you, as administrator. Homora only uses the result.

1. Run OpenWrt 25.12.7 or later with `uhttpd-mod-ubus`, `rpcd-mod-iwinfo` and `rpcd-mod-luci`.
   An image with LuCI normally has them. If the router has no HTTPS listener, `luci-ssl` adds one.
2. Create the access list `/usr/share/rpcd/acl.d/homora.json`. It grants reads only:

   ```json
   {
     "homora": {
       "description": "Read-only access for Homora",
       "read": {
         "ubus": {
           "system": ["board", "info"],
           "network.interface": ["dump"],
           "network.device": ["status"],
           "iwinfo": ["devices", "info", "assoclist"],
           "luci-rpc": ["getDHCPLeases", "getBoardJSON"]
         }
       }
     }
   }
   ```

   Do not add `file`, `uci`, `rc`, `scan` or any `write` entry. To never share client data, leave
   `"iwinfo": ["devices"]` and `"luci-rpc": ["getBoardJSON"]`; `info` under `system` stays. Add the file to
   `/etc/sysupgrade.conf`, or a firmware upgrade removes it.

   **`getBoardJSON` is optional.** It only feeds the router ports list. It returns the whole `/etc/board.json`,
   which on some devices also holds the factory Wi-Fi password. Homora discards it, but the login you create
   can read it. Leave `getBoardJSON` out to keep it unreadable; everything else works without it.

3. Create a login that has only that list. `uhttpd -m` prints the password hash. **Never leave the
   password option empty: rpcd then accepts any password.**

   ```sh
   uhttpd -m 'a-long-random-password'
   uci add rpcd login
   uci set rpcd.@login[-1].username='homora'
   uci set rpcd.@login[-1].password='<the hash printed above>'
   uci add_list rpcd.@login[-1].read='homora'
   uci commit rpcd
   /etc/init.d/rpcd restart
   ```

4. Give the router a certificate with the name you will type. The certificate OpenWrt generates by
   itself is marked as not being an authority, so Homora does not accept it as a CA. Either use one
   from your own CA or make a self-signed one on your computer (use `IP:192.168.1.1` instead of
   `DNS:` if you connect by address):

   ```sh
   openssl req -x509 -newkey rsa:2048 -nodes -days 397 -subj '/CN=router.lan' \
     -addext 'subjectAltName=DNS:router.lan' -keyout uhttpd.key -out uhttpd.crt
   ```

   Install them as `/etc/uhttpd.crt` and `/etc/uhttpd.key`, run `/etc/init.d/uhttpd restart` and keep
   the key private. Keep `/ubus` unreachable from the WAN (the default firewall does).

5. In Homora, add an **OpenWrt** connection with the HTTPS address without a path, the username and
   the password, attach `uhttpd.crt` (or your CA) under _Advanced_ and allow the private network.
   The name must resolve from the Homora backend (see `compose.extra-hosts.yml`).
   With a certificate attached, this connection trusts it alone, not the public authorities: attach
   your CA's root, and nothing if a public authority issued the router's certificate.

**Upgrading an access list.** `getBoardJSON` is new. An access list written for an earlier version keeps everything
it had, and the ports card says what is missing. To add it, put `"getBoardJSON"` in the `luci-rpc` list of
`/usr/share/rpcd/acl.d/homora.json` and run `/etc/init.d/rpcd restart`.

**Removing access.** Delete the login or change its password and run `/etc/init.d/rpcd restart` to
end its sessions at once. Without the restart Homora stops within five minutes, the longest it keeps
a session. Deleting or editing the connection in Homora also drops the session and the consent.

If the access list refused every read and you then fix it and restart `rpcd`, Homora can take up to
five minutes to read again: it remembers a call refused twice for that long.

**What the virtual router showed:** on 2026-12-25, every read above except `getBoardJSON`, added later, with
the access list and login commands as written; the summary, clients, DHCPv4 and DHCPv6 leases and the screens;
traffic recording equal to the router's counters; a self-signed certificate made with the command above accepted
and the router's own one refused; each refused, missing, wrong-password and wrong-CA case reported as such.

On 2026-12-26 `getBoardJSON` and the router ports were read from a virtual x86/64 router with 25.12.7: the access
list with and without `getBoardJSON`, ports with and without link and disabled, bridge VLANs and a router without
`rpcd-mod-luci`. Its `board.json` declares only `eth0` and `eth1`; further ports were added to that file by hand,
and their states came from the router.

**Not verified, to be checked on hardware:** real radios and drivers (including ones that report no
signal), 5 and 6 GHz, other architectures, the port list on a real box (DSA switches, whether names match the box,
which drivers report speed, SFP ports) and on a `swconfig` switch, VLAN interfaces outside the port list, mesh and
multi-link (MLO) interfaces, large routers and the load of one collection per minute.

### MikroTik

**Validated on virtual software, not on hardware.** On 2026-12-26 Homora read an official Cloud Hosted
Router image, stable 7.25.3, running under QEMU with KVM. No RouterBOARD and no radio were used. The
long-term 7.24.8 image was downloaded from MikroTik and its published SHA-256 matched; it was not
booted. The hand-written fixtures remain those written from the RouterOS 7.26 manual, which was ahead
of stable that day. A sanitized recording of the 7.25.3 answers sits beside them.

A read-only source for one RouterOS router. Homora speaks HTTPS to `www-ssl`, authenticates with HTTP
Basic, and sends only `GET`. The address is the origin with no path. Every request carries a short
`.proplist`. Homora never asks for `eap-identity`, `ssid` or `dhcp-hostname`. A private CA uses the
connection's existing CA field; there is no MikroTik-specific certificate field. The name in the URL
must appear in the certificate.

**Version matrix.**

| RouterOS                    | State                                                                 |
| --------------------------- | --------------------------------------------------------------------- |
| 7.25.3 CHR, stable, virtual | Read on 2026-12-26. QEMU, no hardware. Only the `routeros` package.   |
| 7.24.8 CHR, long-term       | Official image. Published checksum matched. Not booted.               |
| 7.26 manual                 | Hand-written fixtures. The manual site was ahead of the stable image. |
| Other boards and versions   | Not checked.                                                          |

**Least privilege.** Create a dedicated group. Do not use the built-in `read` group: it also includes
`reboot`, `sensitive`, WinBox and SSH
([User](https://manual.mikrotik.com/docs/authentication-authorization-accounting/user)).
`/user/group/add` revokes every policy it does not list
([REST API](https://manual.mikrotik.com/docs/developer-guides/rest-api)):

```
/user/group/add name=rest-read policy=read,api,rest-api
```

Then add a user in `rest-read` with a long random password. `sensitive` is not granted.
[The REST guide](https://manual.mikrotik.com/docs/developer-guides/rest-api) describes it as the
policy that reveals passwords and keys, and `export show-sensitive`. None of the fields Homora reads
are in that set
([list of sensitive parameters](https://manual.mikrotik.com/docs/getting-started/configuration-management/list-of-menus-with-sensitive-parameters/)).
If a later RouterOS hid one of those fields behind `sensitive`, Homora would leave it unknown rather
than ask for the policy.

**What is read**

| Menu                                          | Used for                                                                |
| --------------------------------------------- | ----------------------------------------------------------------------- |
| `/rest/system/resource`                       | Version and uptime.                                                     |
| `/rest/interface`                             | Whether each interface is up, and `rx-byte` / `tx-byte`.                |
| `/rest/interface/wifi/registration-table`     | Wi-Fi stations: band, signal, bytes, authorization.                     |
| `/rest/interface/wireless/registration-table` | Legacy stations, also when `wifi` is empty. One row per MAC.            |
| `/rest/ip/dhcp-server/lease`                  | Hostname and IPv4 address for a station already listed. Never presence. |

Interface `rx-byte` and `tx-byte` stay the router's received and sent counts. They feed Homora's
existing interface traffic history, because any integration that implements `prepareNetworkCounters`
is a traffic source. Fast Path counters are not requested. How long an interface has been up is not
in this print, so that duration stays unknown.

Interfaces whose type ends in `-in`, and names enclosed in `<...>`, are omitted from the summary
and traffic history to avoid exposing session identities. This also omits any unrelated interface
matching those rules; `pppoe-out` remains. Interface names may contain Unicode and spaces (up to
64 characters, without control characters). A signal outside -127 to 0 dBm is unknown.

Access points are inferred from stations, so when the last client leaves a radio, that radio is
absent from the list and its departure may not be recorded. The
[interface reference](https://manual.mikrotik.com/docs/cli-reference/interface/) describes `type`
as a string but does not enumerate the radio types, including virtual interfaces; Homora does not
infer them from unconfirmed values.

Wired clients are not observed, so the wired count stays unknown, never zero. An empty registration
table is zero Wi-Fi clients only when `wireless` is absent or empty too. A missing menu (HTTP 400
or 404 on both registration tables) is unsupported, not zero clients, and the lease menu is not
requested. The `routeros` package still answers the `wifi` table with HTTP 200 and `[]` when no
wifi driver is installed, so Homora reads `wireless` whenever `wifi` answers, including when that
list is empty. HTTP 400 or 404 from `wireless` leaves the `wifi` list as it is: an empty one is
zero clients, with no gap. Any other `wireless` result fails the observation instead of reporting
that zero as complete.

The [Wireless](https://manual.mikrotik.com/docs/wireless/) manual (RouterOS 7.26) says the new and
the old CAPsMAN can run at the same time on `routeros` + `wireless`, and that the built-in radios
then use only the legacy driver. New CAPsMAN stations stay on the `wifi` table and local legacy
stations stay on the `wireless` table, so both can list clients. Homora keeps both. A MAC that
appears in both is listed once, and the `wifi` row wins.

**Client bytes, from the station's point of view.** The
[Wi-Fi registration table](https://manual.mikrotik.com/docs/cli-reference/interface/wifi/registration-table/)
defines `bytes` as bytes transmitted to the client and received from the client. Homora stores the
access point's `tx` as the client's download and the access point's `rx` as the client's upload.
`signal` is the strength in dBm that the access point receives, and it is not inverted. The
[wireless registration table](https://manual.mikrotik.com/docs/cli-reference/interface/wireless/registration-table/)
uses the same `tx` and `rx` names for "sent and received" bytes; the same mapping is applied, and a
recording that disagrees is a validation gap. Interface counters are not flipped.

One registration row can name several bands, for example `6ghz-be,2ghz-be,5ghz-be` for Multi-Link
Operation. Homora keeps the row and leaves the band unknown when more than one band is present, or
when any token is not recognized. A measured zero stays zero. A missing byte count is omitted, not
stored as zero. Values Homora cannot read stay unknown.

On the `wifi` menu, `authorized` true or yes is online; false or no is offline. A missing or
unreadable flag is presence unknown. Membership of that table is not treated as online.

The
[wireless registration table](https://manual.mikrotik.com/docs/cli-reference/interface/wireless/registration-table/)
is "the clients connected to an access point and, on a station, the access point it is connected
to." A row whose `ap` is false is a connected client. A row whose `ap` is true is another access
point and is skipped. That menu has no `authorized`, and Homora does not ask for one. The same page
describes `802.1x-port-enabled` as whether data exchange is allowed; Homora does not read it, so a
station still completing 802.1x is shown connected because it is in the table.

A DHCP lease supplements a station that is already in a registration table. It never creates a
client and never marks anyone online. Only `bound` leases are used. DHCPv6 is not read.

**CAPsMAN.** Clients of access points managed by Wi-Fi CAPsMAN are listed on the controller by
`/interface/wifi/registration-table/print`
([WiFi CAPsMAN](https://manual.mikrotik.com/docs/wireless/wifi/capsman/)), so that controller is in
scope and Homora does not call a second menu. CAPsMAN for the `wireless` package is a different
system under `/caps-man`
([CAPsMAN for the wireless package](https://manual.mikrotik.com/docs/wireless/abgn/capsman/)).
Homora does not read it. An empty local `wireless` table is zero local clients, not "no CAPsMAN
clients."

**Failures.** The transport drops error bodies, so Homora uses only the status
([troubleshooting table](https://manual.mikrotik.com/docs/developer-guides/rest-api)):

| Result                                                             | Meaning                                                                                                                                                                       |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP 401                                                           | Rejected login. The manual groups a wrong password, a group without `rest-api`, and a user `address` that excludes Homora. They cannot be split.                              |
| HTTP 500                                                           | Refused. The group lacks `api` (`not allowed`) or `read` (`not enough permissions`). The body is dropped, so the two stay one refusal.                                        |
| HTTP 403                                                           | REST is not being served. Unavailable, not a bad password.                                                                                                                    |
| HTTP 400 or 404 on both registration menus                         | Neither menu is present. Unsupported. The manual's 404 example is a missing record id; these reads do not use one, and the body is dropped, so 400 and 404 are treated alike. |
| Unknown CA, or a certificate name that is not the one connected to | Certificate failure, separately.                                                                                                                                              |
| No answer in time, or a body over 2 MB                             | The observation fails closed. Both are unavailable, and Homora still tells a timeout from an oversized body.                                                                  |
| Router text                                                        | Never shown.                                                                                                                                                                  |

**What the virtual CHR showed (7.25.3, 2026-12-26).** The group command above was used unchanged.
The user had `read`, `api` and `rest-api`, and not the other policies. A private CA signed the
`www-ssl` certificate, and `www-ssl` was set to `tls-version=only-1.2`. Homora connected with that
CA attached. TLS 1.2 was negotiated and the CA verified the certificate. The router refused TLS 1.3.
The lab host could not offer TLS 1.0 or 1.1, so those were not tried. A wrong password was HTTP 401.
A group without `rest-api` was HTTP 401. A group without `read`, and a group without `api`, were
each HTTP 500. A CA that did not sign the certificate, and a name that was not on it, failed as
certificate errors. Writes with the read user were refused: an address change, the identity and a
reboot each returned HTTP 500, and the configuration did not change. `GET /rest/system/resource` and
`GET /rest/interface` returned strings for numbers, booleans and uptime (`4m25s`, `16m`, `16s`).
`.proplist` with a field the menu does not have returned HTTP 200 and omitted that field. Interface
byte counters matched the console at the same moment. After `/system/reboot`, the next traffic
sample was skipped as a restart and the stored bytes did not jump. After an interface was removed
and added again under the same name, the new `.id` was skipped as a different device and its bytes
were not added to the old series. With only the `routeros` package,
`GET /rest/interface/wifi/registration-table` returned HTTP 200 and `[]`. Asked on its own,
`GET /rest/interface/wireless/registration-table` returned HTTP 400. Homora now reads `wireless`
in that case too; a 400 leaves the empty `wifi` list as zero clients, with no gap. Neither the
`wifi` nor the `wireless` package was installed. No radio client was present, so `bytes`, `band`
and `authorized` were not seen. A synthetic DHCP client on an isolated network was `bound`. Its address and name did not
appear as a client. Wired clients stayed unknown. Homora's own screens were used: the connection
test, the router summary, individual collection after consent, Wi-Fi, devices and traffic recording.
Homora refuses `127.0.0.0/8` even when private networks are allowed, so the lab address was not a
loopback address.

**Not confirmed, so left unknown or out of scope.** How REST encodes a composite `bytes` value
(named forms `tx:N,rx:N` and an object with exactly `tx` and `rx` are accepted; a bare pair is
unknown). Whether `band` arrives as anything other than the documented comma-separated print (an
array of strings is also accepted). The JSON name of `authorized` (requested as `authorized`).
HTTP 400 on a registration menu cannot be split from `Session closed`. On this CHR `wireless`
answered 400, so the empty `wifi` list stayed zero; a router whose `wireless` table has stations
was not seen. Wireless-package CAPsMAN. DHCPv6. A
numeric uptime with no unit. TLS 1.0 and 1.1. Real radios, other boards, and RouterOS other than
7.25.3.

### UniFi Network

**Validated on virtual software, not on hardware.** A read-only source for one site on a local UniFi
console, over the official Network integration API. The specification used is OpenAPI 3.1.0, title
"UniFi Network API", version **11.1.65**, fetched on 2026-12-26 from
<https://developer.ui.com/network/v11.1.65/openapi.json>. That version is the specification, not a
Network build Homora has read. Homora calls only the local server
`https://{console}/proxy/network/integration`. It does not call the cloud connector.

**What is read.** Every call is GET, and only these:

| Call                                     | Used for                                                                           | Without consent |
| ---------------------------------------- | ---------------------------------------------------------------------------------- | --------------- |
| `GET /v1/info`                           | Application version                                                                | Yes             |
| `GET /v1/sites`                          | Check the site id you typed                                                        | Yes             |
| `GET /v1/sites/{siteId}/devices`         | Device state and which devices are access points, switches or gateways             | Yes             |
| `GET /v1/sites/{siteId}/clients?limit=0` | How many clients are connected, and nothing about who they are                     | Yes             |
| `GET /v1/sites/{siteId}/clients`         | Connected clients and, for a wireless client, the access point in `uplinkDeviceId` | No              |

Paths above are under `/proxy/network/integration`. Names, MAC addresses and IP addresses from the
summary calls are discarded. With individual collection, off by default, a wireless client's access
point is that uplink when the device list says the uplink is an access point. A wired uplink is not
an access point. **VPN and Teleport clients are not called wired or Wi-Fi**: the schema gives them
no MAC address and no uplink, and a MAC or uplink that still appears is ignored. Listed clients are
connected. A DHCP lease is not read, and is not presence.

**Not on the official summary.** These four operations do not include signal, band, bytes per
client or interface counters. The widget says so. Homora does not derive band from an access-point
radio or bytes from an uplink rate. `GET .../devices/{id}/statistics/latest` is in the same OpenAPI
and is not called: it has CPU, memory, uplink rates and radios, not a client's signal and not
interface octet counters. The only `rxBytes` and `txBytes` in that OpenAPI belong to hotspot guest
authorization, which is not called.

**Optional undocumented reads.** With **Undocumented readings** on, off unless the stored value is
exactly true, Homora also sends two classic GETs that Ubiquiti does not document, with the same API
key: `GET /proxy/network/api/s/{site}/stat/sta` and `GET /proxy/network/api/s/{site}/stat/device`.
`{site}` is that site's `internalReference` from the official site list, not the site UUID.
`stat/sta` also needs individual consent. It is not part of the cached summary. Stations are joined
to the official client list by MAC and may add band and signal. Band is only the radio tokens `ng`
(2.4), `na` (5) and `6e` (6). Signal is the integer `signal` field when it is from -120 to 0.
Client `tx_bytes` and `rx_bytes` stay unknown: the cited samples do not say whether they count the
client's bytes or the access point's. `stat/device` adds each of `wan1`..`wan6` that has both
`rx_bytes` and `tx_bytes`, stored under the official device UUID. A port table and an uplink are
not added to those WAN counters. With the field off, neither path is requested, and interface
counters say they are not supported until the field is turned on. That status is not a failed
attempt and not a zero sample. A refusal, a redirect, an HTML page or an unexpected shape leaves
only that part unavailable. It does not mark the key as rejected and does not pause the official
connection. An update can remove these paths. The key may still be allowed to change settings;
Homora only sends GET.

**Pages.** `offset` starts at 0 and `limit` is at most 200. One read walks at most five pages, 1,000
rows. A device list longer than that is incomplete, and no partial total is shown. A client list
longer than that keeps the pages already read and says it was cut. A total that changes while the
pages are read is a declared gap. The site list is walked until the configured id appears or the
list ends. Past the page cap, the site is not reported missing: the unread part might hold it. A
duplicate site id fails the read.

**The key may be allowed to write.** The published Getting Started for Network 11.1.65 and for
10.4.57 (both read on 2026-12-26) say to sign in at unifi.ui.com, open **Settings → API Keys**,
choose **Create New API Key**, and copy the key once. Neither page says the key is read-only.
[Site Manager v1.0.0](https://developer.ui.com/site-manager/v1.0.0/gettingstarted) does document
**Read Only** and **Read & Write**, for `https://api.ui.com` only. That choice is not in the Network
steps, and a Site Manager Read Only key is not a limit on this local API. The local OpenAPI
publishes writes, including `POST` on devices, and declares no read-only scheme. **Homora only sends
GET** to the calls in the table. Create the key as the Getting Started describes, then paste it
here. Prefer a key you can revoke. Do not paste a Site Manager key and expect it to be read-only on
the console.

On virtual UniFi OS Server 6.0.24, with no internet and no Ubiquiti account, a local owner created
the key in the console. A permission list on that create request was ignored: the key copied the
owner's full permissions. The owner could not create a key for another user. A local read-only
administrator, with network management set to read-only and without permission to view or edit API
keys, could neither list nor create a key and was not given one. That account's console session is
not accepted by the official integration API. Writes from that session were refused
(`api.err.NoPermission`). A write with the owner's key was authenticated and then refused because
the body was incomplete (`api.err.ApGroupMissing`, `api.err.NoEdit`). No setting was changed.

**Connection.** HTTPS only, origin only, no path. Type the site UUID; Homora checks it against the
site list and there is no picker. For a private certificate, attach its CA. A self-signed server
certificate can be attached itself, including one that is not marked `CA:TRUE`. UniFi OS Server
6.0.24 signs its own certificate that way, and Node trusts it when it is the configured anchor. A
certificate that is neither a CA nor self-signed is still refused. Allow the private network when
the address is private. The name in the address must be one the certificate lists. On this UniFi OS
Server the calls need the `/proxy/network` prefix. The same path without it returns the console's
web page, not the API. A standalone Network Application (the `.deb`) was not tested and may omit
that prefix. Homora still sends it.

**Fixtures.** `info`, `sites`, `devices` and the client count are the documented page shape with
synthetic identifiers (RFC 7042 documentation MAC addresses and TEST-NET-1). The consented client
list is hand-written from the same schema, plus `rssi`, `signal`, `tx_bytes` and `rx_bytes` on one
row, which the official parser must ignore. `stat/sta` and `stat/device` are hand-written from the
third-party notes cited in [ADR 0084](decisions/0084-unifi-internal-read.md). The empty classic
envelope from the virtual console matches that hand-written shape. The fixture
`applicationVersion` of `11.1.65` is the OpenAPI version, not the Network build that was read. No
station, signal, band or counter was present, so those rows were not replaced with a recording.
Identifiers from the console were not saved.

**Virtual software, no hardware (2026-12-26).** UniFi OS Server 6.0.24 (ucore 6.0.132) with Network
10.6.109 ran in QEMU, with no adopted device and no Ubiquiti account. Homora saved the connection,
tested it and read the official summary: application version `10.6.109`, the one configured site,
and zero devices and clients. With undocumented readings off, the Network access log showed only
the official `/integration/v1` paths. The log records those paths after the OS proxy strips
`/proxy/network`; Homora still sends the prefix. With the switch on, `stat/device` appeared only
after traffic recording was turned on, and `stat/sta` only after individual consent. Both returned
HTTP 200 `{"meta":{"rc":"ok"},"data":[]}`. An empty `stat/device` list is a successful counter read
with no interfaces: nothing is stored as zero, and the traffic page does not call it a failed
attempt. A list that contains devices but no WAN counters stays unavailable. A wrong CA failed the
test. After the console service restarted, the next successful read returned the same empty
summary. A missing or wrong key, after
setup, is HTTP 401 `{"error":{"code":401,"message":"Unauthorized"}}` on both the official and the
classic paths. A device or client path for a site id that does not exist is HTTP 404
`api.resource-not-found`. A classic site name that does not exist is HTTP 401
`api.err.NoSiteContext`, and that refusal does not fail the official summary.

**Not verified.** No hardware. No adopted device, so no client, signal, band, byte counter, VPN or
Teleport row was seen. No other UniFi OS or Network version. The standalone Network Application
was not installed. A key that is actually read-only was not available on this console.
[ADR 0084](decisions/0084-unifi-internal-read.md) is accepted.

### OPNsense

**Validated with virtual software, not on hardware.** A read-only source for one OPNsense firewall
over HTTPS. On 2026-12-26 Homora was run against the official OPNsense 26.7 nano image in QEMU. The
firewall reported `OPNsense 26.7-amd64`, core 26.7, core hash `821598263`, FreeBSD 15.1-RELEASE-p1
and Kea 3.0.3. No hardware was used. The field names were first read from the OPNsense core tag
**26.7.11** and from FreeBSD 14.3.0 `netstat`; that image used the same names. Homora sends the API
key as the user name of HTTP Basic and the secret as the password. It never scans the network and
it never writes. A private CA is accepted on the connection, the same way as other integrations.

**What is read**

| Read               | Method and path                                           | When                                                                                                                        |
| ------------------ | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Product version    | `GET /api/diagnostics/system/system_information`          | Summary. The hostname in `name` is dropped.                                                                                 |
| Uptime             | `GET /api/diagnostics/system/system_time`                 | Summary and interface counters. Only the English `formatUptime` string is parsed. A translated string is unknown, not zero. |
| State table size   | `GET /api/diagnostics/firewall/pf_states`                 | Summary. `result: failed` is unknown, not zero. `pf_statistics` is not called.                                              |
| Interface counters | `GET /api/diagnostics/interface/get_interface_statistics` | Summary and counters.                                                                                                       |
| ARP neighbors      | `GET /api/diagnostics/interface/get_arp`                  | Individual collection only. No `resolve`.                                                                                   |
| NDP neighbors      | `GET /api/diagnostics/interface/get_ndp`                  | Individual collection only.                                                                                                 |
| Kea DHCPv4 leases  | `GET /api/kea/leases4/search`                             | Only with consent and **Read DHCP leases** on.                                                                              |
| Kea DHCPv6 leases  | `GET /api/kea/leases6/search`                             | Only with consent and **Read DHCP leases** on.                                                                              |

`get_interface_statistics` comes from `netstat -i -n -W -b -d --libxo json`. One interface is several
keys (`[description] (device) / address`). The address in the key is not copied. The link row is the
one whose `network` is `<Link#N>`, with or without a MAC, and it matches `netstat -ibn`. A tunnel
such as PPPoE (`pppoe0`) or WireGuard (`wg0`) repeats the device name in that key instead of a MAC.
On FreeBSD 15.1 the address rows are smaller per-address counters, not a second copy of the device
total, so they must not be added. Devices named `lo*`, `enc*`, `pflog*` and `pfsync*` are skipped.
A VLAN is kept, and so is a link that has no MAC. On the virtual firewall the VLAN link row matched
the console (0 received, 42 sent). The physical interfaces were not compared with the console in the
same second. That firewall had no PPPoE or WireGuard interface. A missing byte count leaves that
interface unknown; a measured zero stays zero. There is no per-client byte count, no Wi-Fi, no band
and no signal. The summary and the traffic history list each device on its own and do not add one
interface to another.

A neighbor is not presence. Clients are stored the way an OpenWrt lease with no station is stored:
not online, and the wired and wireless counts stay unknown rather than zero. An expired ARP row is
skipped; when ARP expires while NDP is still active, the observed address changes from IPv4 to IPv6
and starts a new sighting interval. The firewall's own interface MACs (from `get_interface_statistics`)
are excluded from neighbors when that read succeeds, while static ARP entries for other devices are
kept. The vendor name is not kept.

**Privileges on 26.7.11.** **All pages** (`page-all`, pattern `*`, in
`src/opnsense/mvc/app/models/OPNsense/Core/ACL/ACL.xml`) is not required for any read below.

| Part                    | Privilege                           | ACL id                                 | Homora calls                 | The privilege also allows                                                 |
| ----------------------- | ----------------------------------- | -------------------------------------- | ---------------------------- | ------------------------------------------------------------------------- |
| Version, uptime, states | Lobby: Dashboard                    | `page-system-login-logout`             | The three summary GETs above | The dashboard, disk, resources, temperature, mbuf, swap and CPU usage     |
| Interface counters      | Diagnostics: Netstat                | `page-diagnostics-netstat`             | `get_interface_statistics`   | Protocol, socket, BPF, memory and netisr statistics, and the netstat page |
| ARP                     | Diagnostics: ARP Table              | `page-diagnostics-arptable`            | `get_arp`                    | `search_arp` and the ARP page                                             |
| NDP                     | Diagnostics: NDP Table              | `page-diagnostics-ndptable`            | `get_ndp`                    | `search_ndp` and the NDP page                                             |
| Optional leases         | Services: DHCP: Kea(v4) and Kea(v6) | `page-dhcp-kea-v4`, `page-dhcp-kea-v6` | The two lease searches       | Changing Kea, `POST .../delLease`, and controlling the service            |

The first four privileges are in
`src/opnsense/mvc/app/models/OPNsense/Diagnostics/ACL/ACL.xml`, except Lobby: Dashboard, which is in
the core ACL file above. The Kea privileges are in
`src/opnsense/mvc/app/models/OPNsense/Kea/ACL/ACL.xml` (core, not the plugins repository). There is
no read-only lease privilege in this tag. See
[ADR 0085](decisions/0085-opnsense-dhcp-lease-privilege.md).

Confirmed on that virtual firewall with a user that did not have **All pages**. Each privilege covers
only its own read: HTTP 200 with it, and HTTP 403 without it. Lobby is not required for the other
reads. The 403 body is `{"status":403,"message":"Forbidden"}`. Either Kea privilege can start and
stop both the DHCPv4 and the DHCPv6 servers. The v4 privilege cannot read or change v6, and the
reverse. With both Kea privileges, that user was allowed to delete a lease and to stop and start the
Kea service. Deleting a lease that was not there returned an error from Kea, not 403. Adding a
firewall rule stayed 403. Without the Kea privileges, delete, service status, service stop and
adding a rule were all 403. The warning on the form matches this.

**Read DHCP leases** is off by default. While it is on, the form shows this warning: the OPNsense
privileges Services: DHCP: Kea(v4) and Kea(v6) can also change DHCP, delete leases and control the
service. Homora only reads leases, and only while this is on. With the field off, no Kea request is
sent. On the virtual firewall the access log had no `/api/kea/` line while the field was off, and
both searches returned 200 while it was on and individual collection was consented. Without the Kea
privileges those searches returned 403 and Homora recorded the gap `leases-unavailable`; the summary
still succeeded. While Kea is stopped, both searches return HTTP 200 with empty rows, so that gap is
not recorded and the lease address is simply absent. A refusal, a missing plugin, or a failed lease
read does not drop the summary, the counters, or neighbors that were read. Only `state === 0` is
kept, and it is still not presence. A Kea v6 host name on this image had a trailing dot. Homora keeps
that text. When the same client also has a v4 lease, the stored host name is the v4 one.

Create a user under **System: Access: Users**, give it an API key, and assign only the privileges
for the parts you want. Attach the CA that signed the web certificate, and allow the private network
when the firewall is on your LAN. The default OPNsense web certificate is self-signed: attach that
certificate itself. The name you type must be on the certificate. A wrong CA, or a
name that is not on the certificate, fails the connection test as a certificate error. A wrong API
key fails it as rejected, and the firewall answers 401. Homora refuses an address in `127.0.0.0/8`
even when private networks are allowed.

**Not confirmed:** any hardware, a running firewall on tag 26.7.11 or on 27.1, uptime strings in a
language other than the English `day` / `days` plus clock, and a same-second console comparison of
the physical interface totals. After a reboot of this image, dnsmasq bound UDP 67 and 547 while the
Kea processes were already running, so Kea was not the listener until dnsmasq was stopped.

```text
Integration: OPNsense    Service version: 26.7 (virtual nano image)    Date: 2026-12-26
Validated by: virtual run    Homora commit: a2c3046b
- [x] Connection saved with an API key that has the privileges above and not All pages
- [x] Summary shows version, uptime, states and one row per interface link
- [x] Address keys in interface statistics do not appear and are not added
- [x] Neighbors are listed and are not shown as present
- [x] With Read DHCP leases off, no request reaches Kea
- [x] With it on, and only with individual collection, v4 and v6 leases are read
- [x] A refused Kea read leaves the rest of the connection working
- [x] Wrong key is recorded as rejected
- [x] A private CA is accepted and a wrong CA is refused
- [x] A restart inside 150 seconds is recorded as restarted; a slower return is a gap
- [ ] No key, secret, MAC, address or client name in the UI log, MCP or the summary
Notes / deviations: virtual software only, no hardware. Core hash 821598263. A stopped Kea
search is HTTP 200 with no rows, not the leases-unavailable gap. The v6 host name kept its
trailing dot. Counters on em0 and em1 were not paired with the console in the same second.
The connection screen and the Network overview show the version, uptime, states and the
three interfaces, and no key or secret. MCP was not exercised. Consented sightings still
store a neighbor MAC and, when leases are read, its address and host name. A link row is
`network` `<Link#N>`, with or without a MAC. PPPoE and WireGuard were not on this firewall.
The screen and the traffic history do not add one device to another.
```

## Home page widgets

Integration presentations can also be placed on pages, using an existing connection chosen by the administrator. The source is verified against the type contract and continues using host transport and caching. Exports include neither connections nor credentials: the preview indicates that these widgets will be ignored and need to be recreated. Legacy rows without a card remain on the Integrations screen. See [ADR 0019](decisions/0019-widget-sdk.md).

## Weather source providers (SRC-15)

The `homora:weather` (version 1) source contract in `@homora/widgets` provides a normalized read-only weather payload (`current` conditions, up to 5 `daily` forecast days, `location`, `unit`, `provider` attribution, and `cache` metadata) and a bounded backend geocoding endpoint (`GET /api/weather/geocode`) for widget configuration. Search queries are never stored in the database or sent with host/user metadata.

All weather requests run on the backend through `network-request.ts` with `allowPrivate: false`, HTTPS only, DNS pinning, no redirects, a 6-second timeout, and a 128 KB response limit. Weather observations are cached in memory for 10 minutes keyed by provider, rounded coordinates, and unit (`metric` or `imperial`), with concurrent request deduplication. Failed requests are never cached, and provider credentials are never exposed to the browser, audit logs, or MCP.

| Provider       | Auth                   | Endpoints                                                                                                        | Quotas and rate limits (checked 2026-11-17)                       | Terms and attribution                                           | Status                   |
| -------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------ |
| Open-Meteo     | Keyless (default)      | `GET https://api.open-meteo.com/v1/forecast`, `GET https://geocoding-api.open-meteo.com/v1/search`               | Free tier: 600/min, 5,000/hr, 10,000/day (weighted by query size) | Non-commercial use on free tier; CC BY 4.0 attribution required | Implemented, unvalidated |
| OpenWeatherMap | API key (vault-sealed) | `GET https://api.openweathermap.org/data/2.5/weather`, `/data/2.5/forecast`, `GET /geo/1.0/direct` (v2.5 / v1.0) | Free tier (no card): 60 calls/min, 1,000,000 calls/month          | Standard API v2.5 terms; API key stored encrypted in vault      | Implemented, unvalidated |

Live-provider validation against real Open-Meteo and OpenWeatherMap endpoints remains pending; current tests use hand-written fixtures constructed from official API documentation.
