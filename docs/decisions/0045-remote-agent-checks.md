# ADR 0045: Checks from remote networks with the push agent

**Status:** Accepted — implemented; validation on a real second network pending.

**Date:** 2026-12-02

## Context

[Issue #446](https://github.com/JhonatanMedeiros/homora/issues/446) asks how to monitor services on a network Homora
cannot reach (an isolated VLAN, a Docker network on another host, a remote site behind NAT) without exposing them to
Homora's network.

What exists today, read from the code on 2026-12-02:

- **The push agent** (`scripts/docker-push-agent.mjs`, image target `discovery-agent`, published as
  `homora-discovery-agent`) is one standalone file with no dependencies. Every 30–240 s it posts the labeled container
  inventory to `POST /docker-push/inventory` and, with `HOMORA_AGENT_SHARE_STATE=true`, container state to
  `POST /docker-push/state` ([ADR 0003](0003-docker-push-discovery.md), [ADR 0036](0036-docker-container-state.md)). It
  needs the Docker socket and an HTTPS origin; it authenticates with a per-source bearer token (only its SHA-256 hash is
  stored in `docker_push_sources`). Homora never connects to it. There are at most ten sources.
- **The agent routes** (`apps/backend/src/routes/docker-push.ts`) share one scope: 60 requests per minute, a body limit
  per path, JSON only, any `Origin` header refused. The bundled nginx configurations forward only
  `docker-push/(inventory|state)`, and `app.ts` exempts the same two paths from the web origin check.
- **Freshness** is five minutes by server receipt time (`PUSH_FRESHNESS_MS` in `discovery/push.ts`). Revoking deletes
  container state; rotating discards what the old token sent; removing deletes the source.
- **The monitor engine** (`monitoring/monitor.ts`) reads every row of the `monitor_targets` view, probes the due ones
  with `checkService` (`monitoring/probe.ts`) and hands all states to one `publish` callback in `app.ts`. That callback
  feeds, in order: observations and history, the measurement guard, degraded tracking, notifications and incidents.
  Monitors that are not cards are probes ([ADR 0020](0020-monitors-and-probes.md)).
- **Checks** are `http`, `ping`, `tcp`, `dns`, `tls`, `keyword`, `json`, `postgres`, `mysql` and `redis`
  (`packages/shared/src/services.ts`), validated by `validateProbe` (`packages/shared/src/probes.ts`). Every type goes
  through `authorizeDestination` (`apps/backend/src/network/`): pinned DNS, no redirects, TLS validated, private ranges
  (10/8, 172.16/12, 192.168/16, fc00::/7) only with an opt-in, and special ranges (loopback, link-local, 100.64/10,
  documentation, multicast…) always refused.
- **The measurement guard** (`monitoring/measurement.ts`) is one global instance. When at least four measured monitors
  and 80% of them fail with the same reason for two cycles, it opens one row in `measurement_incidents`, masks the
  matching failures as `unknown` for incidents and notifications, writes one inbox entry and one audit event, and blanks
  the public status page from that moment. It sends nothing to notification channels.
- **Incidents and alerts** ignore `unknown` states ([ADR 0024](0024-incidents-and-alert-thresholds.md)).

Already decided in the issue: **checks are defined on the agent host.** Homora never sends targets to an agent, so a
compromised Homora cannot use agents to scan other networks.

## Decision

### 1. Agent shape: extend the existing agent

The same image, the same source and the same token gain an optional check runner. One container per remote host covers
inventory, state and checks. Without a checks file the agent behaves exactly as today.

Hosts without Docker are a real case for this feature (a VLAN with only appliances), so the inventory becomes optional:
`HOMORA_AGENT_DOCKER=false` turns off inventory and state and removes the need for the socket. The default stays `true`.

**The agent runs Homora's own check code, not a copy.** The checks and the destination policy are security-relevant and
must give the same answer in both places, so repeating them in the standalone file (as ADR 0036 did for the small state
mapping) is rejected. Instead:

- `checkService` and what it needs (`monitoring/probe.ts`, `network-checks.ts`, `database-handshakes.ts`,
  `check-body.ts` and `network/network-policy.ts`, `network/network-request.ts`) move to a new workspace package,
  `packages/checks`, that depends only on `@homora/shared` and `@homora/utils`. The backend imports it through its
  existing `network/` and `monitoring/` entry points, so no other backend import changes.
- The agent becomes a workspace app, `apps/agent`, holding today's inventory and state code unchanged plus the runner.
  The `discovery-agent` image is built from `pnpm --filter @homora/agent deploy --prod`, like the backend image, and
  installs `iputils-ping` so ping checks work as they do in the main image. The image name, variables and behaviour stay
  the same; only its contents change.

### 2. Check definitions on the agent

`HOMORA_AGENT_CHECKS_FILE` names a JSON file mounted read-only. JSON, because Node reads it without a dependency and the
shared validators already speak its shapes.

```json
{
  "version": 1,
  "checks": [
    {
      "key": "nas-web",
      "name": "NAS web",
      "type": "http",
      "address": "https://nas.lan",
      "expectedStatus": "2xx"
    },
    {
      "key": "nas-health",
      "name": "NAS health",
      "type": "keyword",
      "address": "https://nas.lan/health",
      "match": "ok",
      "interval": 120
    },
    { "key": "printer", "name": "Printer", "type": "ping", "address": "http://192.168.20.5" },
    { "key": "db", "name": "Postgres", "type": "postgres", "address": "postgres://10.0.3.4:5432" }
  ]
}
```

| Field            | Rule                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------- |
| `key`            | Stable identity: `^[a-z0-9][a-z0-9-]{0,62}$`, unique in the file                        |
| `name`           | What Homora shows; the probe name rules (1–80 characters, trimmed)                      |
| `type`           | Any shared check type                                                                   |
| `address`        | The probe address rules for that type (`isCheckUrl`): no credentials, query or fragment |
| `interval`       | Seconds, 30–3600 (`CHECK_INTERVAL_MIN`/`MAX`), default 60                               |
| `expectedStatus` | As for probes (`200`, `2xx`, `3xx`…), HTTP types only                                   |
| `match`          | As for probes, required by `keyword` and `json`                                         |

- Each entry is validated with `validateProbe` from `@homora/shared`, so the rules are the ones the web form applies.
- **Limits:** 100 checks per file, at most 5 checks running at once (the engine's concurrency), the same timeouts as
  in Homora, the file itself at most 256 KiB.
- **Errors are clear and fatal at start-up:** an invalid file stops the agent with the entry index, the key and the
  field (`checks[3] (printer): invalid interval`), never the address or match text. The file is read once; changing it
  means restarting the agent, which keeps the running set and what was reported consistent.
- **Private addresses are allowed by default on the agent.** The file is written by the operator of that host, which is
  the explicit choice the web form's private opt-in stands for, and private targets are the point of this feature. The
  special ranges stay refused, as in Homora. No `insecureTls` option is offered; a private CA can be given with
  `HOMORA_AGENT_CHECKS_CA_FILE`, used for checks only, like the monitoring trust bundle
  ([ADR 0021](0021-monitoring-private-tls-trust.md)). `HOMORA_AGENT_CA_FILE` keeps meaning the CA to reach Homora.

### 3. Results

A new endpoint, `POST /docker-push/checks`, with the source token, in the existing agent scope (rate limit, JSON only,
no `Origin`, HTTPS). Body limit 128 KiB. The agent posts on its existing cycle (`HOMORA_AGENT_INTERVAL`, 30–240 s),
independently of inventory and state: one failing never blocks the others.

```json
{
  "version": 1,
  "checks": [{ "key": "nas-web", "name": "NAS web", "type": "http", "interval": 60 }],
  "results": [
    {
      "key": "nas-web",
      "at": 1764680000000,
      "reason": "responding",
      "latencyMs": 42,
      "httpStatus": 200
    }
  ]
}
```

- **`checks` is the catalogue** the agent runs: key, name, type and interval. **The address and match text never leave
  the host.** Homora does not need them, so it cannot leak them, show them on a public page or be tricked into probing
  them. The catalogue replaces the previous one each time.
- **`results` holds the latest result per key** since the previous accepted post, at most one per key: `at` (agent
  clock, epoch milliseconds), `reason`, `latencyMs`, and `httpStatus` or `certExpiresAt` when the type produces them.
  Never response bodies, headers, error messages or resolved addresses.
- **The server derives the state from the reason**, from the monitor's existing vocabulary: `responding`, `redirect`,
  `login-required`, `reachable`, `cert-expiring` are available; `unexpected-status`, `not-found`, `error-status`,
  `no-response`, `content-mismatch`, `cert-expired`, `cert-invalid` are unavailable; `destination-blocked` and
  `unchecked` (ping missing on the agent) are unknown. An agent cannot send a state that contradicts its reason.
- **Strict validation, all or nothing:** unknown fields, an unknown version, a key twice, a result for a key outside the
  same post's catalogue, more than 100 entries, a latency outside 0–60,000 ms or a reason outside the list rejects the
  whole post with 400, storing nothing; the previous data ages normally.
- **Order:** a result is accepted only when its `at` is newer than the last accepted for that key (so a repeated post
  changes nothing) and not more than 60 s ahead of server time. Its observation time is the **server receipt time**, as
  for inventory; the agent clock only orders results. As in ADR 0003, there is no replay protection beyond TLS and the
  token.
- **History resolution** is the larger of the check interval and the push interval. A 30-second check behind a
  240-second push yields one sample per push. Failure thresholds count samples, so this is stated in the guide.

### 4. How results become monitors: the user accepts each check

A reported check is a **suggestion** until someone accepts it, as discovered containers are. Nothing becomes a monitor,
an alert or a public status entry because an agent said so.

- **Storage** (one additive migration):
  - `agent_checks`: `source_id` (references `docker_push_sources`, cascade), `key`, `name`, `type`, `interval`, the last
    accepted result (`reason`, `latency_ms`, `http_status`, `cert_expires_at`, `agent_at`, `received_at`) and
    `reported` (whether the current catalogue still lists it). Primary key `(source_id, key)`. At most 100 per source.
    No history before acceptance.
  - `agent_monitors`: `monitor_id` (references `monitors`, cascade, primary key), `source_id`, `key`, unique
    `(source_id, key)`. The `monitors` row itself is an ordinary probe row with the reported name and type,
    `check_url` NULL and `is_public` false.
  - `docker_push_sources.checks_received_at`: when the source last reported checks, so silence is measured per source
    (a token rotation resets it to the rotation time).
- **Accepting** (`POST /api/discovery/sources/:id/checks/:key/accept`, web session, audited) creates both rows in one
  transaction, checking that the source is not revoked and the key is in the current catalogue.
- **An agent can only report for its own keys** by construction: keys are scoped by the source its token resolves to;
  there is no way to name another source or a monitor id.
- **The engine does not probe agent monitors.** `createMonitoringSource` also returns which monitors are agent monitors;
  for those, the engine reads the newest accepted result instead of calling `checkService`, and the monitor is due when
  a newer result has arrived. Everything after that is the existing `publish` pipeline: observations, uptime and
  rollups, degraded latency, incidents with their thresholds, notifications, maintenance windows (results received
  during a window are recorded as `maintenance` and not counted), the inbox and, when someone turns it on, the public
  status page. No parallel path.
- **What the user can change:** the name shown, public status, alert settings, maintenance windows and dependencies,
  through the existing monitor endpoints. Type and interval belong to the agent; the probe edit form does not offer
  them. Agent monitors appear with the probes, marked with the agent's name, and the source detail lists them.
- **A key that disappears** from the catalogue keeps its monitor and history; its state becomes `unknown` and the source
  detail says "no longer reported by the agent". The user deletes the monitor when they want, which deletes its history
  as deleting a probe does.
- **Not in this change:** configuration export and import, agent proposals and MCP tools, consistent with probes in
  ADR 0020. Device apps see agent monitors as monitors, with no new field.

### 5. Silent agent: a measurer failure per agent

An agent that stops posting is its own measurer failing, so it is treated like the measurement guard's failures, but
scoped to that agent, and it alerts once.

- **The measurement guard becomes one instance per measurer:** Homora itself, and each source with at least one agent
  monitor. `measurement_incidents` gains a nullable `source_id` (NULL is Homora, as every existing row). Each instance
  only sees its own monitors, so a broken remote network never masks local failures or the reverse, and the existing
  widespread-failure rule (four monitors, 80%, two cycles) also catches an agent whose own DNS or network is broken.
- **Silence:** no accepted checks post for five minutes (`PUSH_FRESHNESS_MS`, by server receipt time, the same window
  as inventory). Then:
  - the agent's measurer opens one measurement incident with reason `agent-silent` at once, without the two-cycle
    confirmation (the five minutes already are the confirmation);
  - all its monitors become `unknown` with `unmeasured: true`, so no service incident opens and no per-check alert is
    sent;
  - one inbox entry names the agent (`measurement-down`, with the source name), and one audit event is written.
- **Recovery:** the first accepted post closes the incident (`measurement-up`), and states resume from the new results.
  Results stamped before the incident closed never count later, as the guard already does with its floors.
- **A single check without a fresh result** for twice its interval plus five minutes, while the agent still posts,
  becomes `unknown` (`unchecked`) without an incident: the agent is alive but that check is not running.
- **Revoking or removing a source is deliberate,** not silence: its monitors become `unknown` without an incident.
  Revoking keeps monitors and history; removing the source deletes its agent monitors and their history, after the
  interface says how many it will delete. Rotating keeps monitors and acceptance and discards the last results.
- **Public status page:** the blind period from a measurement incident applies only to that measurer's public monitors.
- **Alert channels:** an agent's silence also sends **one message to every enabled notification channel** when it
  starts and one when it ends, through the existing delivery (queue, retries, webhook signing). The message names the
  agent and how many monitors it holds; it carries no check names or addresses. Agent silence is the first measurement
  event sent to channels; Homora's own measurement incidents keep going to the inbox and audit log only, as today.
  Widespread failures reported by a live agent (the two-cycle rule) follow the existing measurement behaviour: inbox and
  audit only.

### 6. Network policy on the agent

The agent calls the same `checkService` with the same `authorizeDestination`: DNS resolved and pinned, no redirects
followed (a redirect is reported as `redirect`), TLS validated against the system store plus the optional checks CA,
response bodies read only by `keyword` and `json` and capped at 1 MB, and nothing read is sent. Private ranges are
allowed by the agent's configuration (section 2); special ranges, including 100.64.0.0/10, stay refused. A refused
destination reports `destination-blocked`, which is `unknown`, never an outage.

### 7. Security

- **Token scope:** the source token can only post inventory, state and checks for its own source. It cannot read
  anything, cannot name another source or monitor, and is not an MCP or web credential. One token serves the three
  routes, as one source is one host.
- **Revocation** stops everything at once: a revoked or rotated token gets 401 and stores nothing. Revoke and remove
  delete the source's `agent_checks`; rotation clears their last results.
- **Limits:** 128 KiB body, 100 catalogue entries and 100 results per post, the existing 60 requests per minute and ten
  sources. A rejected post changes nothing.
- **Untrusted data:** names are plain text, never HTML, rendered escaped. They are not written to logs; logs carry the
  source id, key and reason only. Reasons are enumerated, so no free text from the agent reaches incidents,
  notifications or the inbox except the source's name, which the administrator chose in Homora.
- **Agent logs** never include the token, addresses, match text or response content: only key, type and reason.
- **Forwarding:** `/docker-push/checks` must be added to both bundled nginx configurations, the development proxy and
  the web origin exemption (`DOCKER_AGENT_PATHS`). People with their own reverse proxy must add it, as for state.

### Compatibility

| Server | Agent            | Result                                                                                 |
| ------ | ---------------- | -------------------------------------------------------------------------------------- |
| New    | Old              | Inventory and state as today; the source shows no checks                               |
| Old    | New, no checks   | As today: the agent never calls the new path                                           |
| Old    | New, checks file | Inventory and state work; the checks post gets 404, logged once per cycle without body |
| New    | New, checks file | Checks appear as suggestions; nothing is monitored until accepted                      |

The migration is additive (two tables, one nullable column on `measurement_incidents`). Existing monitors, incidents and
history are unchanged; without agent monitors the engine, the guard and the public page behave exactly as today.

## Alternatives

- **A separate checks agent:** a second image and container per host, a second token and a second identity to revoke,
  for the same host and the same network position. Rejected for the operator's cost.
- **Repeat the checks in the standalone agent file:** no build change, but two copies of the destination policy and ten
  check types would drift, and the copy is the security boundary. Rejected.
- **Bundle the agent into one file with esbuild:** keeps a one-file image but adds a build dependency and a second build
  path. Kept as a fallback if the deployed agent tree is unreasonably large.
- **Homora sends targets to agents:** already rejected by the issue (agents become a scanner for whoever controls
  Homora).
- **YAML checks file:** friendlier to write, but needs a parser dependency in the agent.
- **Send addresses with the catalogue:** the user would see what is checked, but internal topology would leave the host
  and sit next to a public status flag. The name is chosen by the operator for people to read.
- **Send every result, not the latest:** full sample resolution and backfill after an outage of Homora, but results
  would arrive out of order and the engine and incidents work one state per cycle. Can be added later with a version 2.
- **Create monitors automatically:** faster, but an agent (or whoever holds its token) would decide what Homora alerts on
  and could flood the monitor list. Rejected in favor of reviewable changes.
- **One global guard that also counts agent monitors:** a silent agent with many checks would mask Homora's own
  failures, and an agent with few checks would never reach the four-monitor threshold. Rejected.
- **Silence as N service incidents:** exactly what the issue asks to avoid.

## Consequences

- The agent image grows from one file to a deployed Node tree; its size is measured in the implementation.
- `packages/checks` moves backend code, which touches files other work may change; the move is mechanical and keeps the
  backend's entry points.
- Agent monitors are probes without an address: code that lists probes must handle `check_url` NULL for them and never
  pass them to `checkService`.
- Measurement incidents gain a measurer; the inbox and audit texts name the agent when there is one. Notifications gain
  an agent-silence event, translated in English and Portuguese like the existing messages.
- Ten sources and 100 checks per source bound the whole feature at 1,000 remote checks.
- Targets reached only through a carrier-grade NAT range (100.64.0.0/10, which some VPN overlays use) stay refused on
  the agent as in Homora; widening the policy is a separate decision.

## Decisions reviewed

Approved by the maintainer on 2026-12-02, with decision 8 changed from the proposal.

1. Extend the existing agent and move the checks into `packages/checks`, built with `pnpm deploy` (instead of bundling
   or copying).
2. `HOMORA_AGENT_DOCKER=false` for check-only hosts.
3. JSON file, read at start-up, 100 checks, 30–3600 s; private ranges allowed by default on the agent, no insecure TLS.
4. Addresses and match text never leave the agent host; Homora shows the operator's name for each check.
5. Latest result per key per push; history resolution is the larger of check and push interval.
6. Each check is accepted by the user before it becomes a monitor; type and interval stay owned by the agent.
7. One measurement guard per measurer (new `source_id` on `measurement_incidents`); silence after five minutes opens one
   incident at once.
8. Silence alerts through the inbox, the audit log **and one message to notification channels** on start and on
   recovery. (Proposed: inbox and audit only.)
9. Removing a source deletes its agent monitors and history; revoking keeps them.

## Implementation slice

One pull request:

- `packages/checks` (moved code, tests moved with it), `apps/agent` (inventory, state, check runner, config parsing),
  Dockerfile and CI targets.
- Backend: `POST /docker-push/checks`, migration, `agent_checks` and `agent_monitors`, acceptance route, engine source
  for agent monitors, per-measurer guard, silence and its channel notification, public page blind period, nginx and proxy paths.
- Interface: the source detail lists reported checks with state and last report, and accepts them; agent monitors in the
  monitors list with the agent's name; English and Portuguese.
- Documentation: the Docker discovery guide gains a remote checks section with a file example, in English and
  `docs/pt-BR/`; architecture updated.

Validation required:

- Config parsing: every field, limits, duplicate keys, clear errors without addresses.
- Agent against simulated HTTP, TCP, TLS and database targets on private addresses; policy refusals; no body or address
  in what it posts or logs.
- Endpoint: own keys only, revoked and rotated tokens refused, malformed, oversized, unknown version, duplicate key,
  result outside the catalogue, future and repeated `at`; nothing stored on rejection.
- Acceptance races with revocation; silence opens exactly one incident and recovers; a single stale check; no response
  bodies stored; local guard unaffected by agent monitors and the reverse.
- Migration with existing data; old and new agent and server combinations.
- Keyboard, narrow screens, light and dark themes, both languages.
- A real second network, recorded separately; until then, state that only simulated targets were used.
