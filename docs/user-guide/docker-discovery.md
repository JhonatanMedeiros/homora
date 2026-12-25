---
description: 'Suggest cards from running Docker containers using labels, a restricted socket proxy or remote agents.'
---

# Docker discovery

Docker discovery suggests cards from running containers. It is off by default and adds nothing until you review and
confirm on the **Integrations** page. It reads only running containers from one configured Docker daemon (or remote
agents), scans on demand, and never updates existing cards.

## Label your containers

Add labels to the containers you want suggested:

```yaml
services:
  jellyfin:
    labels:
      homora.url: http://192.168.1.10:8096
      homora.name: Jellyfin # optional, defaults to the container name
      homora.group: Media # optional, defaults to "Docker"
      homora.description: Movies and shows # optional
      homora.icon: brand:jellyfin # optional
```

The Homepage labels `homepage.href`, `homepage.name`, `homepage.group`, `homepage.description` and `homepage.icon` also
work; `homora.*` wins when both are set. Labels never turn on monitoring of private addresses.

Containers without a `homora.url` or `homepage.href` label are not suggested; a collapsed list names them (up to 100).
Homora does not guess addresses or ports.

## Enable discovery

::: warning The Docker socket is privileged
A read-only socket mount does not make the Docker API read-only. Use these options only on a trusted host and keep the
proxy on a trusted private network with no published port: anyone who can reach it can read container metadata and labels
and export container filesystems (`GET /containers/{id}/export`), potentially exposing application data.
:::

### Docker Compose

Start the restricted proxy with the override:

```bash
# Published image (from a repository checkout)
docker compose -f compose.release.yml -f compose.docker-discovery.yml up -d

# Or when building from source
docker compose -f compose.yml -f compose.docker-discovery.yml up -d --build
```

This starts `tecnativa/docker-socket-proxy` (container GET endpoints only, no published port) and sets
`HOMORA_DOCKER_HOST=http://docker-proxy:2375` on the backend. If you use a standalone `compose.yml` without cloning the
repository, copy the `docker-proxy` service and `HOMORA_DOCKER_HOST` environment variable from
`compose.docker-discovery.yml` into your Compose file.

### Coolify or another single-Compose platform

A platform that reads only one Compose file cannot combine the override. On the Docker host running the Homora backend:

1. Find the Docker network attached to the backend (`docker inspect <backend-container>`) and use it as
   `<project-network>` below. It is often the app UUID, but do not assume so.
2. Start the proxy on that network, with the same pinned image as the override:

   ```bash
   docker run -d --name homora-docker-proxy --restart unless-stopped \
     --network <project-network> --network-alias docker-proxy \
     -e CONTAINERS=1 -e POST=0 \
     -v /var/run/docker.sock:/var/run/docker.sock:ro \
     tecnativa/docker-socket-proxy:0.3.0@sha256:9e4b9e7517a6b660f2cc903a19b257b1852d5b3344794e3ea334ff00ae677ac2
   ```

3. Set `HOMORA_DOCKER_HOST=http://docker-proxy:2375` as a runtime environment variable on the **backend** service and
   redeploy. If the platform only supplies Compose interpolation variables, add
   `HOMORA_DOCKER_HOST: ${HOMORA_DOCKER_HOST}` to the backend's `environment`.
4. [Verify](#verify-and-troubleshoot). The proxy lives outside the app stack: update it yourself and reconnect it if the
   platform recreates the network.

### Direct Unix socket

Outside the supplied Compose setup, the backend can use `HOMORA_DOCKER_HOST=unix:///var/run/docker.sock` if its process
can access the socket. That gives it direct privileged access to the daemon, so prefer the restricted proxy.

### Custom proxies

A custom proxy must allow `GET /containers/json` and return a JSON array with HTTP 200. Homora uses a 5-second timeout,
accepts at most 4 MiB per response and processes the first 1,000 containers. The connection is unencrypted HTTP, so keep
it on a trusted private network.

## Review before adding

Select the suggestions you want and choose **Review and add**. Nothing is created until you confirm in the dialog.

- Adjust the **name**, **group** or **address** of each card. The server checks edits with the same rules as labels (name
  up to 80 characters, group up to 40, an `http` or `https` address without credentials), and each row shows whether it
  will be created, already exists, or is not valid and why. Duplicates of existing cards are not created.
- The address is only a suggestion. `localhost`, `127.x` and names without a dot (such as `http://web:8080`, which often
  resolve only inside Docker) are flagged, not blocked.
- Allowing monitoring on a private network is a separate choice in this dialog; labels and edits never grant it.
- After you confirm, the dialog lists the result for every selected container: created, already exists, not valid or
  no longer found.

If the cards, labels or remote inventory change while you review (or the inventory goes stale or its source is revoked),
the confirmation is rejected, nothing is created, and you review again.

## Remote Docker agents

### Create a source

In **Integrations → Docker discovery → Remote agents**, create a named source and copy its token immediately: it is
shown once, and you generate a replacement if you lose it. Homora stores only a hash.

- There is a maximum of ten sources, including revoked ones until removed.
- Revoking a source is permanent; to use that host again, remove it and create a new one.
- Rotating a token discards the source's last inventory. Removing a source deletes its inventory, not imported cards.

### Run the agent

The discovery agent is published to GHCR as a multi-architecture image (`linux/amd64` and `linux/arm64`):
`ghcr.io/jhonatanmedeiros/homora-discovery-agent:latest` (pin a release tag such as `:<version>` when reproducibility
matters).

Put the token in a protected file readable by the account that runs the agent, which also needs access to the Docker
socket. For example, on Linux (substitute your own paths and Homora's HTTPS origin):

```bash
docker run -d --name homora-discovery-agent --restart unless-stopped \
  --user "$(id -u):$(id -g)" --group-add "$(stat -c '%g' /var/run/docker.sock)" \
  -e HOMORA_AGENT_ORIGIN=https://homora.example.home \
  -e HOMORA_AGENT_TOKEN_FILE=/run/secrets/homora-token \
  -v /path/to/protected-token:/run/secrets/homora-token:ro \
  -v /var/run/docker.sock:/var/run/docker.sock:ro \
  ghcr.io/jhonatanmedeiros/homora-discovery-agent:latest
```

To build the agent locally from a repository checkout instead, run
`docker build --target discovery-agent -t homora-discovery-agent:local .` and use `homora-discovery-agent:local` as the
image name.

| Variable                     | Purpose                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| `HOMORA_AGENT_ORIGIN`        | The HTTPS origin of Homora.                                                                      |
| `HOMORA_AGENT_TOKEN_FILE`    | Path to the token file inside the container.                                                     |
| `HOMORA_AGENT_CA_FILE`       | For a private CA: path to its public certificate (mount it). Certificate validation stays on.    |
| `HOMORA_AGENT_INTERVAL`      | 30–240 seconds (default 60). This leaves a nominal one-minute margin before the freshness limit. |
| `HOMORA_AGENT_DOCKER_SOCKET` | Optional path of the Unix socket inside the container.                                           |
| `HOMORA_AGENT_SHARE_STATE`   | `true` also publishes [container state](#container-state). Default `false`.                      |

The agent posts to `/docker-push/inventory` (and, when sharing state, `/docker-push/state`; with checks, `/docker-push/checks`; with capacity metrics, `/docker-push/capacity`), so a reverse proxy must
forward those paths (the bundled nginx does). Use a
private HTTPS reverse proxy as in [Deployment scenarios](deployment.md#deployment-scenarios); public exposure is not
supported.

::: warning Socket access is privileged
The agent only calls `GET /containers/json`, but a compromised agent with socket access could control the daemon. Run only
trusted images on trusted hosts, and never publish the Docker socket or proxy port.
:::

What the agent sends for discovery:

- Only container IDs, the first name and the supported labels; keep secrets out of labels.
- At most 1,000 containers (reads up to 4 MiB from Docker, publishes up to 1 MiB). An oversized or invalid inventory
  fails as a whole and the previous one is kept.

### Run checks from the agent's network

The agent can also run checks from its own network, for services Homora cannot reach directly, such as a second site
behind its own router. Checks are defined on the agent host, in a JSON file; Homora never sends addresses or targets to
an agent, and the agent never sends addresses back.

```json
{
  "version": 1,
  "checks": [
    {
      "key": "nas-web",
      "name": "NAS web",
      "type": "http",
      "address": "https://nas.branch.lan",
      "interval": 60
    },
    { "key": "db", "name": "Postgres", "type": "postgres", "address": "postgres://10.0.3.4" },
    {
      "key": "router",
      "name": "Router",
      "type": "ping",
      "address": "http://10.0.3.1",
      "interval": 120
    }
  ]
}
```

- `key`: lowercase letters, digits and hyphens (at most 63 characters), unique in the file. It links a check to its
  monitor, so keep it when renaming.
- `type`, `address`, `interval` (30–3600 seconds, default 60), `expectedStatus` and `match` follow the
  [probe](services-and-monitoring.md) rules. Up to 100 checks; the file is read at start-up and limited to 256 KiB.
- Private addresses are allowed: reaching the agent's local network is the point. Ranges that are never checked (such
  as link-local and cloud metadata addresses) stay blocked.

Mount the file and point the agent at it. Without a Docker socket, turn discovery off:

```bash
docker run -d --name homora-remote-checks --restart unless-stopped \
  -e HOMORA_AGENT_ORIGIN=https://homora.example.home \
  -e HOMORA_AGENT_TOKEN_FILE=/run/secrets/homora-token \
  -e HOMORA_AGENT_DOCKER=false \
  -e HOMORA_AGENT_CHECKS_FILE=/etc/homora/checks.json \
  -v /path/to/protected-token:/run/secrets/homora-token:ro \
  -v /path/to/checks.json:/etc/homora/checks.json:ro \
  ghcr.io/jhonatanmedeiros/homora-discovery-agent:latest
```

| Variable                      | Purpose                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `HOMORA_AGENT_CHECKS_FILE`    | Path to the checks file inside the container. Without it, the agent runs no checks.    |
| `HOMORA_AGENT_CHECKS_CA_FILE` | For checked services behind a private CA: its public certificate. Validation stays on. |
| `HOMORA_AGENT_DOCKER`         | `false` runs only the checks, without the Docker socket. Default `true`.               |

The agent posts to `/docker-push/checks`; a custom reverse proxy must forward it too. Its log names only the check key,
type and reason, never the address.

In **Integrations → Docker discovery → Remote agents**, **Checks** lists what an agent reports, with its latest result.
**Add as monitor** turns one check into a probe under **Manage → Probes**, with history, uptime, incidents and alerts
like any other monitor. Nothing is monitored until you add it. On the probe, only the name and the public status page
option are edited in Homora; type, address and interval follow the checks file.

What to expect:

- **Resolution:** the agent reports its results with each cycle (`HOMORA_AGENT_INTERVAL`), so history and alerts move
  at that pace, not at the check's interval.
- **Silence:** when an agent sends no checks for five minutes, its monitors read as not measured (not as offline) and
  Homora opens one incident naming the agent, sent once to your notification channels, and again when it reports.
  A Homora restart or token rotation gives agents a fresh five-minute window.
- **A broken agent network** is judged on its own: if most of an agent's monitors fail with the same reason, they read
  as not measured, without affecting monitors Homora checks itself.
- A check dropped from the file stays as a monitor, marked as no longer reported. Revoking the source keeps its monitors
  and history; removing the source deletes them.

### Review remote inventories

Settings shows the last receipt time. An inventory older than five minutes cannot be reviewed or imported. A preview covers
one source at a time; if anything changes before you confirm, review again. A card stays after its source is revoked.

### MCP

`list_docker_push_sources` and `list_docker_push_suggestions` require `discovery:read`. `propose_docker_push_card` also
requires `proposals:create` and still creates a proposal for human review. Revoking a source does not cancel a proposal
already created from it.

## Container state

The **Docker containers** page widget shows which containers need attention. It is read-only: Homora never starts,
stops, restarts or updates a container, and never reads logs or inspects one. It is separate from discovery and off by
default, for each source.

### Turn it on

- **This host:** set up Docker access as in [Enable discovery](#enable-discovery), then switch on **Share container state
  with widgets and device apps** under **Integrations → Docker discovery → This host**.
- **A remote host:** open the source's menu and choose **Turn on container state**, and start its
  [agent](#run-the-agent) with `-e HOMORA_AGENT_SHARE_STATE=true`. Nothing leaves the host unless both are done. Update
  the agent image first: an older agent keeps publishing discovery only.

Containers needing attention of an enabled source also appear, by name, in the [phone app](phone-and-watch.md) of anyone
with a device token.

Then add the widget to a page and choose the source. The widget saves the source by name, so renaming or recreating a
source requires choosing it again.

An enabled source covers **all** its containers, stopped ones included. To leave one out, label it
`homora.state=false`; a remote agent never sends it, not even its name.

### What the widget shows

- **Needs attention:** a failing healthcheck, restarting or dead containers.
- **Stopped and paused:** listed apart, because Docker's list does not say whether someone stopped them on purpose.
- A running container without a healthcheck is shown as **No healthcheck** or, on Docker Engine versions older than 29
  that do not say so, **Healthcheck not reported**. Neither means healthy.
- A container that restarts between two readings can go unnoticed.

| Condition      | Meaning                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------- |
| Unavailable    | The local Docker request failed or the answer was too large. Nothing is assumed about containers. |
| Outdated       | A refresh failed; the widget keeps the last reading and says so.                                  |
| No recent data | The remote agent has not reported for more than five minutes.                                     |
| Nothing yet    | State is on, but the agent has not sent it. Check its version and `HOMORA_AGENT_SHARE_STATE`.     |

### Data and limits

For each container Homora keeps the ID, first name, state and healthcheck result; never images, commands, labels, ports,
addresses, mounts or networks. Container names can reveal personal information: they appear to the signed-in
administrator, and are not added to logs, exports, the public status page, MCP or the phone and watch apps. Container
state does not create monitors, incidents or notifications.

Only the latest reading of each source is kept; turning the source off, revoking or removing it deletes it, and rotating
its token discards it. The local source is read only while a widget asks, at most every 30 seconds. A reading holds up
to 1,000 containers; Docker answers are limited to 4 MiB and agent publications to 512 KiB.

This uses the same `GET /containers/json` access as discovery, with `all=true`, so the restricted proxy needs no new
permission. A custom reverse proxy in front of Homora must also forward `/docker-push/state` for remote agents.

## Verify and troubleshoot

In **Integrations**, the Docker discovery section reports how many running containers a successful scan read, even with
no suggestions; configuration alone does not prove the proxy is reachable.

In MCP, `list_discovery_suggestions` (requires `discovery:read`) actually scans and returns `enabled` and `scanned`
(`get_homora_capabilities` only reports `discoveryEnabled`). For stdio, set `HOMORA_DOCKER_HOST` in the MCP process
itself; HTTP uses the backend setting. Container labels and names are untrusted data.

| Symptom                   | Check and remedy                                                                                                                                                                              |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No suggestions            | Ensure a running container on that daemon has a valid `homora.url` or `homepage.href` label; review any validation warnings.                                                                  |
| `discovery-disabled`      | Set `HOMORA_DOCKER_HOST` in the backend runtime environment (or the stdio MCP process) and restart it.                                                                                        |
| `docker-unavailable`      | Check the proxy is running, reachable on the backend network and permits `GET /containers/json`; check socket access and daemon health. Non-200 responses and timeouts also cause this error. |
| `docker-invalid-response` | Ensure the proxy returns a JSON array no larger than 4 MiB; reduce container metadata or labels if needed.                                                                                    |

The UI shows friendly messages for these errors; MCP may return a generic failure.
