---
description: 'Run Homora with Docker, put it behind an HTTPS reverse proxy and upgrade safely.'
---

# Deployment and upgrades

::: danger Do not expose Homora to a network you do not control
Homora is designed for local use. Until the first administrator account exists, anyone who can reach the port can
create it, so do the first setup from the machine itself, before exposing anything. Compose provides no HTTPS by
itself. [Deployment scenarios](#deployment-scenarios) lists what was tested; it does not make public exposure safe.
:::

## Install with Docker

Requirements: Docker (with Compose recommended).

### Run the release image

Release images (`linux/amd64` and `linux/arm64`, base images pinned by digest) are published to GHCR, so you can run
Homora without cloning or building the repository.

Save this `compose.yml` and run `docker compose up -d`:

```yaml
services:
  backend:
    image: ghcr.io/jhonatanmedeiros/homora:latest
    ports:
      - '${HOMORA_BIND_IP:-127.0.0.1}:8080:8080'
    volumes:
      - homora-data:/app/data
    restart: unless-stopped

volumes:
  homora-data:
```

Or run the image directly with `docker run`:

```bash
docker run -d \
  --name homora \
  --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -v homora-data:/app/data \
  ghcr.io/jhonatanmedeiros/homora:latest
```

From a repository checkout, you can also use the full `compose.release.yml` (which exposes all supported environment
variables) with a pinned version:

```bash
HOMORA_VERSION=<version> docker compose -f compose.release.yml up -d
```

Open <http://localhost:8080> and create the administrator account (see [Getting started](getting-started.md)).

- The image contains the web interface and backend and keeps the API on container loopback.
- The port is bound to `127.0.0.1` by default. Change the bind address with `HOMORA_BIND_IP` (for example `0.0.0.0`)
  only when a reverse proxy on the same private network terminates HTTPS.
- The `homora-data` volume holds the database and its encryption and session keys. For a host directory, make it
  writable by the container's unprivileged user (UID 1000) and never public.
- Stable releases publish exact (`<version>`), minor, and `latest` tags; `latest` moves, so pin an explicit version
  when reproducibility matters.
- The optional remote Docker discovery agent is published separately as
  `ghcr.io/jhonatanmedeiros/homora-discovery-agent` (see [Docker discovery](docker-discovery.md#remote-docker-agents)).

### Build from source

To build the image locally instead of pulling from GHCR:

```bash
git clone https://github.com/JhonatanMedeiros/homora.git
cd homora
docker compose up -d --build
```

### Map a LAN-only name

An appliance with a certificate name that only your LAN resolves (for example a TP-Link Omada Controller) may not
resolve from the backend container. Add an `extra_hosts:` entry to your Compose file, or when using the repository's
`compose.yml`, set `HOMORA_EXTRA_HOST` using the same `name:address` form:

```bash
HOMORA_EXTRA_HOST=controller.example.lan:192.0.2.10 docker compose up -d --build
```

`compose.yml` reads the variable directly, so platforms that run a single compose file can set it in their environment
and redeploy. `compose.extra-hosts.yml` remains available as an override file (for example with `compose.release.yml`).

Certificate verification stays on: the name must appear in the certificate, and a private CA is attached to the
connection.

## Deployment scenarios

| Scenario                                        | How                                                                                                                                    | Status                                                                 |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| This machine only                               | `docker compose up -d` (or `--build` from source); the port stays on `127.0.0.1`.                                                      | Default and best tested.                                               |
| Private network, plain HTTP                     | Not supported by design: only `localhost` may use HTTP, so changes made from other machines over HTTP are refused by the origin check. | Use the HTTPS proxy below.                                             |
| HTTPS reverse proxy on the same private network | See below.                                                                                                                             | Validated once with a local nginx proxy and a self-signed certificate. |
| Public internet                                 | Not supported.                                                                                                                         | Do not do this.                                                        |

### Behind an HTTPS reverse proxy

1. Keep the Homora port on a private network and publish only the proxy. The backend listens on container loopback
   (port 3000) and is not published.
2. Set `HOMORA_ALLOWED_ORIGINS` to the public origin, for example `https://homora.example.home`. It is a
   comma-separated list, HTTPS only, plus `localhost`.
3. Make the proxy forward `Host` and send the real client address in `X-Forwarded-For` (in nginx:
   `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`).
4. Set `HOMORA_TRUSTED_PROXY` to the proxy's address or network, for example `172.18.0.0/16` for a proxy container on
   the Compose network. This lets the per-client login limit (10 attempts per 15 minutes) tell clients apart; without
   it everyone behind the proxy shares one counter, so someone else's failed attempts can lock you out.
5. Do not disable origin validation. The session cookie is `HttpOnly` and `SameSite=Strict`, and gets `Secure` when you
   sign in from an HTTPS origin.
6. Let Homora's security headers through (`X-Frame-Options`, `Content-Security-Policy`, `X-Content-Type-Options`,
   `Referrer-Policy`): do not remove or overwrite them in the proxy. They stop other sites from loading Homora in a frame.

The combined image sets `HOMORA_TRUST_PROXY=127.0.0.1` for its bundled nginx, which overwrites
`X-Forwarded-For`; the backend is bound to container loopback so other containers cannot bypass it.
For a separately deployed backend, `HOMORA_TRUST_PROXY` accepts a comma-separated list of proxy IP addresses
and CIDR ranges (for example `127.0.0.1,10.0.0.0/8`). Unset, empty or `false` ignores forwarded addresses.
`true` trusts every peer for compatibility and lets any client choose its address if the backend is reachable;
prefer an explicit list of trusted proxies, and ensure they safely set `X-Forwarded-For`. For logs and
`/api/health`, see [Logs and health checks](logs.md).

## Upgrade

1. Back up first (see [Backup and restore](import-export-backup.md#backup-and-restore)).
2. Update the image tag in your `compose.yml` (or set the new `HOMORA_VERSION` with `compose.release.yml`). If you build
   from source, run `git pull`.
3. Pull and recreate the container:
   - With a standalone `compose.yml`: `docker compose pull && docker compose up -d`.
   - With `compose.release.yml`:
     `HOMORA_VERSION=<version> docker compose -f compose.release.yml pull && HOMORA_VERSION=<version> docker compose -f compose.release.yml up -d`.
   - From a source checkout: `docker compose up -d --build`.

The `homora-data` volume is preserved and migrations run on startup inside a transaction. There is no automated
downgrade: if a migration fails, keep the original volume and restore a backup into a working copy. To roll back after an
upgrade, restore the backup taken before it and run the image of the previous version with that copy; what you recorded
after the backup, such as [knowledge](knowledge.md), is not carried back. For an installation
that matters, try the upgrade on a copy first.

### From the two-container setup

The old `frontend` container can still occupy port 8080. After backing up, run
`docker compose up -d --build --remove-orphans` (or add the flag to the release Compose command), including any overrides
you still use, such as `compose.docker-discovery.yml`. Keep the same project name and volume.

### Reclaiming database space

Migration `0019` rewrites history rows but does not shrink the database file; space is reused as 30-day retention deletes
old rows. To reclaim it now, stop Homora and run `sqlite3 data/homora.sqlite 'VACUUM'` after a backup (it needs free disk
space about equal to the database size). Homora never runs it automatically.
