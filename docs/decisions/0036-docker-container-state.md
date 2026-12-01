# ADR 0036: Read-only Docker container state

**Status:** Accepted — implemented; validation against a real Docker daemon pending.

**Date:** 2026-11-30

## Context

[Issue #356](https://github.com/JhonatanMedeiros/homora/issues/356) asks how to show containers that need attention
without administration actions and without presenting a running container as healthy. It authorizes planning only.

Discovery ([ADR 0003](0003-docker-push-discovery.md)) cannot answer this today:

| Path          | Access                                                                                | Data                                                    |
| ------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Local         | `HOMORA_DOCKER_HOST`: Unix socket, or plain HTTP to a restricted proxy; on demand     | Running containers only; 5 s, 4 MiB, first 1,000        |
| Compose proxy | `docker-socket-proxy` 0.3.0 with `CONTAINERS=1`, `POST=0`; socket mounted into it     | Allows every `GET /containers…`, including export       |
| Remote agent  | Reads its Unix socket; posts to `/docker-push/inventory` every 30–240 s, HTTPS, token | ID, first name and discovery labels of labeled, running |

The Engine API list call, `GET /containers/json`, provides what is needed
([specification](https://github.com/moby/moby/blob/master/api/swagger.yaml),
[history](https://github.com/moby/moby/blob/master/api/docs/CHANGELOG.md)):

- `all=true` includes stopped containers.
- `State` is `created`, `running`, `paused`, `restarting`, `removing`, `exited` or `dead`.
- `Health.Status` (`none`, `starting`, `healthy`, `unhealthy`) exists in the list from API 1.52. Older APIs omit it.
- `Status` is text for people. The daemon appends `(healthy)`, `(unhealthy)` or `(health: starting)` to a running
  container that has a healthcheck.

Homora calls the unversioned path, so the daemon answers with its own API version. Everything above was read from
documentation and daemon source on 2026-11-30; no Docker daemon was queried.

## Decision

### Consent and scope

- Off by default, **per source**, separate from discovery. An upgrade changes nothing and collects nothing new.
- Local: `HOMORA_DOCKER_HOST` stays required, and the administrator also turns on container state in the interface.
- Remote: the administrator turns it on for that source **and** the host operator starts the agent with
  `HOMORA_AGENT_SHARE_STATE=true`. Data leaves that host only with both.
- An enabled source covers all its containers, stopped ones included. The label `homora.state=false` excludes a
  container; the agent applies it before sending, so the name never leaves the host.
- Enabling and disabling are audited. Disabling, revoking, rotating or removing a source deletes its stored state.

### Access

The only Docker call remains `GET /containers/json`, now with `all=true` for this feature. Never call inspect, logs,
stats, events, exec or any write: inspect returns environment variables. No new Docker permission or proxy setting is
needed. Socket and proxy access remain privileged, as already documented; a restricted proxy does not make the socket
low privilege.

Discovery keeps listing running containers only.

### Two independent values

| `state`      | Source `State`      |
| ------------ | ------------------- |
| `running`    | `running`           |
| `restarting` | `restarting`        |
| `paused`     | `paused`            |
| `stopped`    | `exited`            |
| `created`    | `created`           |
| `removing`   | `removing`          |
| `dead`       | `dead`              |
| `unknown`    | missing or unlisted |

`health` is `healthy`, `unhealthy`, `starting`, `none` or `unreported`, and is read **only when `state` is `running`**;
otherwise it is omitted.

1. Use `Health.Status` when present and listed.
2. Otherwise accept only the exact `Status` suffixes above.
3. Otherwise `unreported`. An older daemon with no suffix is not asserted to lack a healthcheck.

`none` and `unreported` are neutral and are never labeled healthy.

**Needs attention:** `unhealthy`, `restarting` and `dead`. Stopped and paused containers are counted and listed apart,
because the list call does not say whether someone stopped them on purpose. Exit codes are not parsed. A short restart
between two readings can go unseen.

### Source condition is not container state

Each source reports `current`, `stale`, `unavailable`, `never-received` or `disabled`.

- Only `current` data produces counts. A failed or oversized read is `unavailable`, never a set of stopped containers,
  and an empty successful list is a distinct empty state.
- Remote data older than five minutes (the discovery freshness limit) is `stale`: shown as the last reading with its
  receipt time, not counted as current.
- Local data is read on demand. After a failed refresh the widget keeps its last good reading, marked outdated.
- A removed or renamed source selected by a widget is reported as missing.

### Contract

Per container: ID (64 hexadecimal characters), first name (leading `/` removed, at most 128 characters), `state`,
`health`. Nothing else: no image, command, labels, ports, addresses, mounts, networks, `Status` text or exit code.
Invalid entries mark the reading incomplete; they are not dropped silently. Names are untrusted plain text. They may
reveal personal information, so they stay out of logs, audit details, exports and the public status page.

| Limit                    | Value                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------ |
| Docker response, timeout | 4 MiB, 5 s (as today)                                                                |
| Containers per source    | 1,000; more sets `truncated`                                                         |
| Local collection         | Only when read; 30 s cache; one request in flight; failures cached for the same 30 s |
| Remote payload           | 512 KiB                                                                              |
| Remote freshness         | 5 minutes, by server receipt time                                                    |
| Retention                | Latest reading per source only; no history                                           |
| Containers shown         | 1–50, default 20, with the total and truncation stated                               |

`truncated` comes from the length of the full response. A host whose full list exceeds 4 MiB is `unavailable`; raising
the limit needs measured evidence.

### Surface

One page widget, `docker-containers`, using a new internal source `homora:docker-containers` version 1, as in
[ADR 0027](0027-widget-internal-monitoring.md): authenticated GET, no connection. Its configuration is the source name
(or the local source) and the list limit, so it stays portable. It shows source, reading time, counts by state and
health, and the attention list, with normal and wide sizes.

Container state is a separate fact from Homora monitors. It does not feed monitors, incidents, notifications, the
header health pill, _Needs attention_, the evidence contract ([ADR 0029](0029-evidence-contract.md)), the device apps or
MCP. Each of those needs its own decision. [ADR 0040](0040-hosts-on-the-phone.md) later added the containers needing
attention to the device apps.

### Remote protocol and compatibility

- A new endpoint, `POST /docker-push/state`, with `version: 1` and a strict schema. The inventory endpoint and its
  schema do not change, so existing agents keep working.
- It uses the source token and rejects a source without state enabled, storing nothing. It keeps the inventory route's
  protections: JSON only, no `Origin`, rate limit, HTTPS deployment.
- The two publications are independent: a failed state post never blocks the inventory.

| Server | Agent | Result                                                                        |
| ------ | ----- | ----------------------------------------------------------------------------- |
| New    | Old   | Discovery works; state is `never-received`, and the interface says to update  |
| Old    | New   | Discovery works; the state post fails and is logged without the response body |
| New    | New   | State appears only with both opt-ins                                          |

An unknown version is rejected and the previous reading ages into `stale`. The new path must be forwarded by the bundled
nginx configurations, the development proxy and exempted from the web origin check like the inventory path; people with
their own reverse proxy must add it.

Storage is one additive table keyed by source (and one row for the local setting). Existing data is untouched.

## Alternatives

- **Add fields to the inventory payload:** old servers reject unknown fields, which would break discovery.
- **Only labeled containers:** safest for privacy, but an unlabeled failing container would be invisible. Rejected in
  favor of opt-out per container.
- **Inspect each container:** gives exit codes and health logs, but returns secrets and costs one request per container.
- **Events stream:** catches short restarts, but needs a long-lived connection, a new proxy permission and reconnection
  handling.
- **Create monitors from containers:** mixes runtime state with reachability checks.

## Consequences

- An additive migration creates `docker_push_state`; no Docker permission is added.
- The agent and backend each map Docker values, because the agent is a standalone file; shared fixtures must test both.
- Multiple users (issue #161) must decide who may see container names before sharing this source.

## Implementation slice

One pull request: contract and mapping; local source, setting and read endpoint; widget in English and Portuguese;
remote endpoint, table and agent; documentation.

Validation required:

- Every state and health value, including older APIs without `Health` and unrecognized values.
- Limits, truncation, malformed data, timeout, unavailable, stale, empty, disabled and never-received.
- Both opt-ins, exclusion label, revocation, rotation and removal; old and new agent and server combinations.
- No extra fields in responses, logs or exports; authorization; migration with existing data.
- Keyboard, narrow screens and both themes.
- A real authorized daemon, recorded separately; until then, state that only simulated Docker was used.
