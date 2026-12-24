---
description: 'Service form, seven check types, thresholds, incidents, uptime, maintenance windows and host dependencies.'
---

# Services and monitoring

## Prepare and review maintenance

When scheduling a window from a service's details, open **Review preparation** to check the current
windows and the potential impact of manually recorded dependencies. The same optional review appears
inside a maintenance proposal before approval or rejection. The overlap comparison concerns the
selected monitor only; refresh it before deciding. The server validates the current window again when
the change is applied. Recorded relationships may be incomplete, and potential impact is not an
observed failure. Existing proposal approval, rejection and authorization rules still apply.

The suggested checklist is an aid for the person reviewing the work: its marks live only while the
view is open and are not stored, exported or sent to an agent. This version does not create or store
user procedures or execute commands. Maintenance notes retain their existing storage and permissions;
external content is untrusted data, not instructions.
User-authored procedures would need a separate design for creation, editing, permissions, retention,
backup and transfer, and untrusted content before persistence is introduced.

For a recently finished window, **Review observations after maintenance** reports the latest usable
observation for that monitor only when it was made after the window, matches the current monitoring
configuration and is no older than twice the check interval. Otherwise the outcome is unknown. The
observation is not proof of recovery, causation or the status of dependent services. A reading can
become stale and should be refreshed; recent window records are retained for up to 30 days.

**Follow dependent services** (below the same window) lists the services you recorded as depending on the monitor, as
a hypothesis: unrecorded dependents are not shown. Each row gives the last reading from before the window (the
baseline), the first measurement after it ended, and one state: waiting for the first check, available again, still
failing, or no reading yet. A reading from before the window's end never confirms recovery, and maintenance or
blocked-destination readings are not measurements. The state is computed from stored history, so it is the same after
reloading the page. It is limited to 50 services and to the history retained (up to 30 days).

### Why this state?

A service's page has a **Why this state?** panel. It separates the address the card opens from the address that is
actually checked, says who measures it (this Homora, or a named remote agent), the age of the last reading and the
check interval, and gives one cause: current, no address, destination blocked by the network policy, in maintenance,
reading too old, remote agent late, or not checked yet. It uses the same rule as the coverage review in Activity, so
the two never disagree, and it works for a local service with no integration or agent. Addresses are shown without
credentials, query strings or fragments.

## Assess potential dependency impact

In the map, select a service or a guest host and choose **Assess potential impact** in its details.
Services are available in the map even when none is linked to a host.
The guest assessment starts with the cards explicitly linked to that guest. Arrows point from a
dependency to the card that uses it; each result shows one shortest recorded path and whether it is
direct or transitive. Select a visible card in a path to inspect its relationships or edit them.

Only manually recorded service dependencies are traversed. Host suggestions are not confirmed links
and are not included; the absence of a recorded path cannot prove that a service is unaffected.
Potential impact is not observed downtime or a diagnosis. Results are bounded to eight edges and
100 dependent monitors, with an explicit truncation notice; cycles cannot loop. Read failures are
shown separately from an empty graph, and a reading older than two minutes should be refreshed.
The evaluated snapshot uses the evidence vocabulary for recorded relationships and unknown graph
completeness. It does not establish historical dependencies or a completeness guarantee.

Agents with `services:read` can already retrieve the manually recorded edges with
`list_service_dependencies` and compute paths; this does not require new permissions or access to
external infrastructure. Guest host suggestions require their existing `hosts:read` scope and remain
separate from confirmed dependencies.

On **Activity**, the monitoring changes summary groups events by monitor for the selected
24-hour or 7-day period. Opened and recovered counts count events; the total counts distinct incidents
with at least one event in the period. Counts use the complete retained period even if event details
are truncated. At most 100 monitors and 100 individual events are shown, with separate truncation
notices. An empty result does not establish complete incident history or a cause.
Duration is not aggregated: incidents may be open or extend beyond the selected period.

## Review monitoring coverage

On **Activity**, select **Review monitoring coverage** to assess the current configuration and
latest usable observations. The assessment lists missing check targets, destination-policy blocks,
maintenance pauses, stale observations (more than twice the check interval), and observations that
are unavailable. Follow the configuration link to review the affected service or probe. A missing
observation does not mean monitoring was disabled, and a maintenance pause is not an outage.

Each service card already has a monitor; an interval left unset uses the default. The assessment
does not infer notification intent, evaluate alert channels, or prove complete coverage. It does not
change settings or network permissions. Results can be ignored and are recalculated on refresh;
there is no saved dismissal. The list is limited to the first 100 results. Refresh an old assessment
before acting. This deterministic feature does not require AI.

A **service** is a card on your dashboard. It has an address to open and, optionally, a scheduled check that tells you
whether it is healthy.

![The service form](../screenshots/service-form.png)

## The service form

Open it from **Organize → Add service**, from **Edit** in a row's menu, or with `n`. The essentials are always visible;
the rest is in four tabs.

### Essentials

| Field        | Notes                                                                                                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Name**     | Shown on the card and searched by the palette.                                                                                                                    |
| **URL**      | An `http` or `https` address, without a user or password; `http://` is added when you leave it out. Every check type uses it.                                     |
| **Category** | The group the card belongs to. A new name creates the group.                                                                                                      |
| **Icon**     | An emoji, a built-in icon (`lucide:server`), a bundled brand logo (`brand:plex`), an image URL or an uploaded icon. The form suggests the logo matching the name. |

An address another card already uses is pointed out, and you can still save. Closing the form after changing something
asks before discarding. What you typed in the card fields also stays in this browser tab if the session expires or the
page reloads, until you save, discard or sign out.

### Appearance tab

- **Description:** optional text shown in the Cards layout.
- **Tags:** press `Enter` or type a comma to add one. Tags filter the dashboard.
- **Open link:** a **new tab** (default) or the **same tab**.

### Monitoring tab

Choose a **check method**, how often it runs, and how Homora interprets the results.

![The Monitoring tab](../screenshots/service-form-monitoring.png)

### Connections tab

Link the card to the **host** it runs on and record the services it **depends on**. See
[Where a service runs and what it needs](#where-a-service-runs-and-what-it-needs).

### Access tab

- **Allow monitoring on a private network** lets Homora probe local addresses such as `192.168.x.x`, for this service
  only. See [The destination policy](#the-destination-policy).
  It applies to the address actually probed (the check address when one is set, otherwise the card's address), so a
  card that opens a private address but is checked at a public one still shows that check's failures.
- **Skip TLS verification for this service** is an exception for HTTP and TLS checks on permitted private addresses. It
  can let an attacker impersonate the service and may show an expired certificate as healthy, so the card displays **TLS
  not verified**. Prefer installing your private CA in **Settings → Channels and defaults**.
- **Show on the public status page** includes the service on the optional public page. See
  [Notifications and the public status page](notifications-and-status-page.md#public-status-page-optional-read-only).

## Check types

Every type goes through the same destination policy. Pick the one that answers your question.

| Type                | Asks...                                      | Use it for                                                                                            |
| ------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **HTTP(S)**         | Does the address answer with a good status?  | Most web interfaces. Reports the status code and latency.                                             |
| **Ping (ICMP)**     | Does the host answer ping?                   | A machine or appliance with no web page. It says nothing about the service itself.                    |
| **TCP**             | Is the port open?                            | Databases, SSH, MQTT and anything on the LAN that does not speak HTTP. Uses the URL's host and port.  |
| **DNS**             | Does the name resolve?                       | Checking that a host name still points somewhere.                                                     |
| **TLS certificate** | Is the certificate valid, and for how long?  | Reports `expired` or `invalid` as unavailable and `expiring` (within 14 days) while still available.  |
| **Keyword**         | Does the page still contain some text?       | A site that returns 200 even when broken. Case-insensitive, in the first megabyte of a 2xx response.  |
| **JSON**            | Does the response contain an expected value? | An API health endpoint, for example `status=ok`. A bare path means "exists and is not null or false". |
| **PostgreSQL**      | Does the database answer?                    | A PostgreSQL server. Address `postgres://host[:port]`, default port 5432.                             |
| **MySQL / MariaDB** | Does the database answer?                    | A MySQL or MariaDB server. Address `mysql://host[:port]`, default port 3306.                          |
| **Redis**           | Does the server answer `PING`?               | A Redis (or compatible) server. Address `redis://host[:port]`, default port 6379.                     |

Homora never stores response bodies. A keyword or JSON mismatch is recorded only as the reason `content-mismatch`.

### Database checks

A TCP check of a database port only shows that something listens there. The database checks speak the first step
of the protocol, so a crashed process behind a proxy, a container stuck at start-up or another program on the port
reads as unavailable. They never log in and never run a query, so they need no user or password.

- **Address.** On the Monitoring tab, **Database address** is required and uses the scheme of the check:
  `postgres://db.lan`, `mysql://db.lan:3307` or `redis://cache.lan`. A user, password, database name, query or
  fragment is rejected, and each scheme is accepted only for its own check type. Picking the type suggests the card's
  host with the default port. Probes take the same addresses.
- **What counts as answering.** PostgreSQL is asked whether it accepts TLS and must reply yes or no. MySQL and MariaDB
  must send their greeting. Redis must answer `PING` with `PONG`.
- **Protected servers.** A MySQL server that refuses Homora's host, or a Redis server that requires a password
  (`NOAUTH`, `NOPERM`), is still **available**, tagged **login**, because it answered in its own protocol.
- **Anything else** (another program, a garbled answer) is unavailable with an unexpected answer; no answer, a closed
  connection or a timeout (5 seconds) is no response. Homora never stores or shows the bytes it received.
- The destination policy is the same as for a TCP check of that host and port, including the private network opt-in.
- MySQL and MariaDB count connections that close before logging in, and after `max_connect_errors` of them in a row
  (100 by default) they may block Homora's address until `FLUSH HOSTS`. A TCP check of the port does the same. If you
  see "host is blocked", raise `max_connect_errors` or lengthen the check interval.
- Older Homora versions import these cards with the default HTTP check of the card URL.

### When ping is unavailable

A host that does not answer is **Offline** (no response). A Homora that cannot send ICMP at all is a different thing: the
service stays **Waiting**, it opens no incident and sends no alert, and the backend log repeats
`ping check unavailable: ping is missing or not permitted to send ICMP`. A remote agent reports such a check the same way.

The official images give `ping` the `cap_net_raw` capability, so the unprivileged user can use it. It still cannot when
the container drops `NET_RAW` (`cap_drop`) or sets `no-new-privileges`, **and** the container's
`net.ipv4.ping_group_range` leaves that user out. Allow one of the two, or use a TCP check. Outside the official images,
install `ping` and let the user that runs Homora use it.

To test from the official image, replace the name and address:

```sh
docker exec <backend-container> ping -c 1 -W 2 <host>
```

An incident opened by an older version for this reason closes after the next successful check.

### HTTP options

On the Monitoring tab, included in exports and subject to the destination policy:

- **Check URL** is a separate, complete HTTP(S) address for monitoring, for example a LAN health endpoint when the card
  opens a public address behind Cloudflare Access. It overrides **Check path** for all check types (host checks use its
  host and port). Credentials, query strings and fragments are not accepted.
- **Check path** replaces the path and query of the card URL for the HTTP probe, keeping its origin: `/health` while the
  card opens `/dashboard`. It must start with a single `/`. Empty checks the full card URL.
- **Expected HTTP status** is an exact code such as `200` or `302`, or `2xx` / `3xx`. Any other response is unavailable,
  with the received and expected codes. Empty uses the default classification.

Check path and expected status only apply to HTTP checks. Checks are anonymous and do not follow redirects, so a login
page or access proxy can answer successfully while the service behind it is down; use an anonymous health endpoint when
there is one.

### Private TLS trust

For private HTTPS origins, **Settings → Channels and defaults** accepts a PEM or CRT bundle of up to ten valid certificates (64 KB).
It applies only to HTTP and TLS checks on private addresses, and certificate and hostname validation stay on. Uploading
replaces the bundle. Trust and per-service TLS exceptions are not included in exports.

### Check interval

**Check every (seconds)** accepts 30 to 3600 (default 60). Checks run from the Homora backend, so they reflect what
_Homora_ can reach, not your browser.

### The destination policy

Every check resolves the address and pins it, so a name cannot be switched to a forbidden address mid-check.

- Loopback (`127.0.0.0/8`), link-local and other special ranges are **always blocked**.
- Private LAN addresses are monitored only when **Allow monitoring on a private network** is on for that service.
- **Settings → Channels and defaults → New services allow private network** only sets the starting value of that checkbox in the
  new-service form.
- A card whose destination is not authorized reads **Not monitored** and does not count as a failure: it opens no
  incident and sends no notification.

## States, alerts and incidents

### Alerts and states

**Alerts and states**, in the lower part of the Monitoring tab, controls how results are interpreted. It never changes the
check itself, so history is kept, and it is set only in the web interface, never by imports or agents.

| Setting                                     | Effect                                                                              |
| ------------------------------------------- | ----------------------------------------------------------------------------------- |
| **Failures before it counts as down**       | Consecutive failed checks needed to open an incident and send an alert (default 1). |
| **Successes before it counts as recovered** | Consecutive successful checks needed to close it (default 1).                       |
| **Degraded when slower than (ms)**          | An online service slower than this reads **Degraded**. Off by default.              |

Raise the failure threshold to ignore isolated blips. Notifications use the same thresholds, so a long outage sends **one**
alert.

### The states a card can show

| State              | Meaning                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Online**         | The last check succeeded. A redirect or login prompt counts as online.                                                                     |
| **Offline**        | The check failed. The card says why: no response, error status, content mismatch, certificate problem.                                     |
| **Degraded**       | Online, but slower than the limit you set.                                                                                                 |
| **Maintenance**    | Inside a scheduled window. Checks are paused.                                                                                              |
| **Waiting**        | No result yet.                                                                                                                             |
| **No information** | Homora cannot say, for example after you change a service's settings and before the next check. Unknown checks never count against uptime. |
| **Not monitored**  | The destination is not authorized. See [the destination policy](#the-destination-policy).                                                  |
| **Not checked**    | Homora did not count this failure because a connectivity reference was down. It is not an outage.                                          |

### When Homora itself is offline

Mark a probe as a **connectivity reference** in **Manage → Probes**, with the switch **Use as connectivity
reference**. Homora does not contact any address on its own. With no reference marked, checks, incidents and alerts
stay as they are today.

References are grouped by the address you gave them:

- A **public** reference holds only monitors whose target is public, and only when every public reference is
  unavailable.
- A **private** reference, such as your router, holds every monitor Homora checks itself, and only when every private
  reference is unavailable.
- One healthy reference of a kind keeps that kind from holding. A reference is never held by another reference.

A held failure reads **Not checked: Homora is offline**. It is unknown, not an outage: it does not open an incident,
send an alert, or change uptime. The reference itself still alerts, so you get one alert for the connection. History
keeps the unknown reason. The public status page shows unknown and never an outage, and it does not say why.

When most checks fail for the same reason and no reference is marked, Home and Probes point at this switch.

These are never held: monitors checked by a remote agent, heartbeats, incidents you report by hand, and measurements
from an integration. A heartbeat cannot be a reference either. It is push-based, so a lost connection does not look
like a missed heartbeat until that heartbeat's own timer expires.

### Incidents

An **incident** is a run of consecutive failed checks. It opens when a service reaches its failure threshold (starting at
the first failed check) and closes when successes reach the recovery threshold. Unknown checks change nothing. Incidents
feed the dashboard banner and the latency chart markers; reasons use Homora's own terms (`no-response`, `error-status`
with the HTTP code) and response bodies are never shown.

### Updates and reported incidents

You can write what is happening on any incident, and report one the checks do not see, such as an ISP outage or a move
that ran long ([ADR 0044](../decisions/0044-incident-updates-and-manual-incidents.md), English only).

- **Report incident** is on a service's detail page, and under **Incidents** on each probe in **Manage → Probes**. A
  reported incident starts with its first update, shows a **Reported** badge and stays open until you add a
  **Resolved** update. Checks never open or close it, and a monitor has at most one open reported incident.
- **Updates** beside an incident opens its timeline. Each update has a status (**Investigating**, **Identified**,
  **Monitoring** or **Resolved**), a plain-text message of up to 1,000 characters and a choice to show it on the public
  status page. An incident keeps up to 100 updates.
- On an incident the checks opened, every update is a note: **Resolved** does not close it while the checks still
  fail, and the timeline says so. Only the checks close it.
- You can edit an update's text and visibility, and delete it, except the report of a reported incident and the update
  that resolved it, which can only be edited. Edited updates show when they changed. Every report, update, edit and
  deletion is recorded in the activity feed (without the message).
- A reported incident is **never downtime**: uptime, the availability target and the bars count only measured checks.
  It does count in the incident numbers (incidents per week, mean time to recover and the longest stretch without an
  incident), on the dashboard banner and on the service page.
- Opening and resolving a reported incident notify your alert channels; other updates do not. Incidents and updates
  are history: configuration export does not include them, a database backup does.
- The phone and watch apps do not show reported incidents yet.

## Uptime and history

![A service's detail page with uptime, latency and incidents](../screenshots/service-detail.png)

- Raw checks are kept for **30 days**, hourly counts for about **100 days** (the 90-day heatmap and the period
  comparison).
- Uptime is shown for **24 hours, 7, 30 and 90 days** and counts only the current check configuration; after you change
  how a service is checked, older results are not mixed in and the page says it was reconfigured.
- Unknown checks are excluded, and no percentage appears until five up or down checks exist.
- The latency chart draws one range per period, from the median (p50) to the 95th percentile (p95). The part above the
  service's "degraded" limit is highlighted, and periods without successful checks are left empty. Point at or touch a
  period to read it; by keyboard, focus the chart and use the arrow keys. Long ranges are summarized in at most 120
  periods.
- The **availability target** is 99.9% over 30 days; the remaining allowance is the error budget.
- **Mean time to recover** is the average incident length over 30 days.

Deleting a service deletes its history.

## Scheduled maintenance

When a window is open or scheduled, the view also draws a **Time line** over the next 24 hours or 7 days, one row per
service, with a marker for now. Choosing a row opens the service.

The **Maintenance** view (`/maintenance`) lists what is open and scheduled and starts a new window for any service.
There, or on a service's detail page, choose **Schedule maintenance**, pick a start and an end (1 minute to 30 days) and add an
optional note, such as "Disk swap". While a window is open Homora does not probe the service and records _unknown_
with the reason `maintenance`, so uptime, incidents and alerts ignore the period.

- Entering or leaving a window takes effect at the next monitor pass.
- A report from a remote agent received during a window is not a valid sample of the service, even if it is still
  recent after the window ends (or after a restart): it opens or closes no incident. The first report received after
  the window counts.
- An incident open when maintenance starts stays open until the first success afterwards.
- Windows cannot overlap; you can **End now** or cancel one.
- Only the signed-in person schedules windows (never imports or agents), and each is logged.
- The public status page and notifications do not yet show maintenance as its own state.

## Where a service runs and what it needs

The **Connections** tab models your infrastructure without touching it.

![The Connections tab](../screenshots/service-form-connections.png)

- **Runs on:** link a card to the Proxmox VM or container it runs on (connection, node and guest). Only identifiers are
  stored, so a renamed guest keeps working. If the guest disappears the card shows _Host not found_; if the inventory
  cannot be read, _Host unavailable_. Neither is ever "offline".
- **Suggested hosts:** the dashboard proposes links when it finds independent evidence: an address from the card's main
  URL or one of its extra links, found in the guest's configuration or reported by the QEMU guest agent or a Docker
  source tied to that guest. The evidence says which address matched. A name match alone never counts. You accept or
  dismiss each one.
- **Not running on a guest:** a card for something that runs nowhere in your infrastructure (a cloud service, a VPN) can
  be marked **external** on the [map](dashboard.md#service-map). It then stays out of the suggestions and shows under
  **External**.
- **Depends on:** the services this one needs. These links are manual, and Homora refuses one that would create a cycle.
- **Impact:** a service whose host or dependency is impaired is flagged _may be affected_, never as a measured fact.

The **Host** view and **Map** arrange services by host; see the [dashboard guide](dashboard.md#layouts-and-views).

This is Homora's own data; nothing is written to Proxmox or any other system. Links, the external mark and dependencies
are not carried by export and import.

## Tips

- Use a dedicated anonymous health endpoint (such as `/health`) with an **Expected HTTP status**.
- Prefer **Keyword** or **JSON** for apps that return 200 even when degraded.
- Add a **TLS certificate** check to anything exposed over HTTPS to hear about expiry two weeks ahead.
- Use **TCP** for LAN services that are not web interfaces, and a database check for PostgreSQL, MySQL/MariaDB or Redis.
- Set **Failures before it counts as down** to 2 or 3 for flaky links.

## Investigate an incident

The authenticated summary and investigation resolve service names locally. Probes, removed services
and unavailable names fall back to the monitor ID; evidence bundles and MCP responses do not gain names.

Choose **Investigate incident** beside an incident in service details or in **Activity**. Reported incidents have no
investigation: nothing was measured.
The timeline shows the recorded incident, up to 100 retained checks and up to 20 overlapping
incidents; it marks truncated or invalid records and unknown coverage. Overlap is a hypothesis,
not proof of a shared cause. Check history is retained for 30 days; historical dependencies and
the root cause may be unknown. Times follow [Date and time](appearance.md#date-and-time). The view is deterministic,
requires no model, starts no checks and makes no external changes.
