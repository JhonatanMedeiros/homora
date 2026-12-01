# ADR 0040: Hosts and containers on the phone

**Status:** Accepted

## Context

Host load and containers in trouble were visible only in the web. The phone app of [ADR 0034](0034-device-apps.md) was
asked to show them, and [ADR 0036](0036-docker-container-state.md) kept container state away from device apps until a
decision of their own.

## Decision

- **One more read route.** `GET /api/device/hosts` answers with, from each connection that provides a host inventory, the
  name, state, processor, memory and disk of its hosts; and the containers and machines that need attention.
- **What needs attention.** Docker containers that are unhealthy, restarting or dead, from the sources whose container
  state is on. A stopped guest of a host inventory only when a card says it runs on it, because other guests may be
  stopped on purpose.
- **Unknown is said.** A source that fails, takes more than eight seconds, is outdated or sent nothing yet is listed as
  such, and nothing from it counts as healthy.
- **Names and load only.** No identifiers, addresses, images, labels or configuration. At most 50 hosts and 100
  containers or machines.
- **Offered only with a source.** The status names the `hosts` feature when a host inventory connection exists or a
  container state source is on; otherwise the phone shows no section.
- **Every device token**, like the rest of [ADR 0034](0034-device-apps.md), including tokens and sources set up before
  this route existed. The web texts where tokens are created and state is shared say so.

## Consequences

- A leaked token also reveals the names of hosts, of containers in trouble and the load of the hosts.
- Asking reads the host inventory, cached for 30 seconds, and the local Docker state, as the web widgets do.
- The watch shows nothing of this.
