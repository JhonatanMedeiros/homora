# ADR 0047: One monitor read model

**Status:** Accepted

## Context

A monitor is the thing Homora checks. A service card is optional: a probe is a monitor with no card.
Several channels each assembled their own picture of that monitor from `services` and `monitors`:

- the monitoring capability (checks, incidents, uptime)
- probes
- the public status page
- the device status payload
- the REST agent read
- MCP overview tools
- widget monitoring readers

The queries disagreed about ordering, stale results, maintenance and which columns a channel may see.
Check addresses and check settings must not reach the device routes or the public page.

## Decision

`monitoring/monitor-view.ts` exposes `createMonitorView`. `list` returns identity, state, whether a
maintenance window is open, whether the monitor is degraded, the open incident and a coarse uptime
summary. The audience is `public`, `device`, `rest` or `widget`.

- Public and device audiences do not receive check addresses or check settings. The widget audience
  receives check fields only when it did not pass its own roster.
- Widget membership stays the source roster (`source.list()`). That audience does not query settings,
  maintenance windows or coarse uptime; the widget reader keeps its own threshold and availability
  buckets.
- The public audience also returns the hourly and daily counts the status page draws. Percentages stay
  one decimal and are null when nothing was up or down.
- The view does not apply the blind-measurement policy. The REST projector and the public status page
  still do, in the same cases as before.
- `public-status`, `devices/status`, `rest/read` and `widget-monitoring` project the view into the DTOs
  they already return. Response JSON does not change.
- Writes stay in `services/` and the scheduler. Each route keeps its own authentication.
- Rows this module reads are validated with a Zod schema next to the query.

## Alternatives

- **One DTO for every channel.** The public page, the phone and the agent API would share fields one of
  them must not see, or the JSON of the others would change.
- **A repository over `services` and `monitors`.** ADR 0041 already rejects a generic repository. The
  view is one read for one picture, not a home for writes.

## Consequences

A channel that needs this picture calls the view instead of repeating the SQL. A channel that needs a
column the view does not return asks with the audience that is allowed to see it, or keeps a query it
owns. Device status remains a pure function: the application passes the view's state, the open incident
and the degraded flag, and the card list still comes from configuration. Creating the view prepares its
statements on first use, so a caller that only has part of the schema (widget tests) does not pay for
SQL it does not run.
