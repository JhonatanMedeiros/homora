# ADR 0078: Network events

**Status:** Proposed; concluding a departure from a client list, which
[ADR 0075](0075-network-client-collection.md) did not do, needs maintainer review. Implemented and
tested with synthetic data only.

## Context

People want to know what changed on the network: what came and went, which access point a client
moved to, and when a source could not be reached. Homora already records monitor incidents and
measurement failures ([ADR 0024](0024-incidents-and-alert-thresholds.md),
[ADR 0044](0044-incident-updates-and-manual-incidents.md)). Later screens should be able to ask what
the network looked like at a past time and what changed around an incident.

A source lists the clients it sees. It does not report departures, and a list can be short because a
page failed, the collector stopped or the controller lost an access point.

## Decision

### Three records, apart from the sightings

- **Coverage** (`network_source_periods`): stretches of consecutive readings of a source, marked when
  they did not cover every client, and stretches of failed attempts with a fixed reason. Time outside
  a reading stretch is unknown.
- **Comparison state** (`network_event_states`): the last state of each client and access point.
- **Events** (`network_events`): connected, no longer listed, access point changed, and access point
  offline or online, each with the last reading that did not show it and the first that did.

They are written after `recordSightings`, by the same collector and under the same consent. Monitor
incidents and measurement failures are read where they are and are never copied.

### What counts as a change

- Two readings are compared only when they are at most 150 seconds apart. The first reading, and
  the first after a longer gap, is a new starting point: nothing is concluded from it.
- A client is **no longer listed** only when two complete readings in a row leave it out. A reading
  with a gap concludes nothing from absence; missing address leases alone do not count as a gap for
  this. A list that drops to no clients at all, from more than one, is treated as incomplete. Clients
  of an access point reported offline, isolated, pending or missing heartbeats stay unknown, and so
  do those of an access point or radio the reading no longer lists. A source that names an access
  point it never lists therefore records no departure from it.
- A client is **connected** when it was known as not listed, or is new and the previous reading was
  complete.
- A change of access point is evidence of its own and is recorded even from an incomplete reading.
  A change of band is not an event.
- An opposite change within 10 minutes, or a move back and forth between the same two access points,
  is folded into the earlier event, which keeps the first and last time and the number of changes.
  Nothing is folded across a link or unlink of the client, so erasing a device still removes what was
  seen while it was linked.
- A reading at or before the last one stored is ignored, so processing a batch again adds nothing.

A single failed attempt between two readings is not a gap. Gaps less than 10 minutes apart are shown
as one entry, while the stored stretches stay exact.

### Retention and removal

Events of a client are kept 24 hours, as identifiable history
([ADR 0073](0073-network-observations.md)). Events of access points and coverage name no client and
are kept 30 days. The state a reading is compared with lasts as long as what it can produce: 24 hours
for a client, which it names, and 30 days for an access point. Client rows hang from a sighting, so erasing or removing a device and deleting a
connection remove them; after an erasure the next reading is a new starting point. Turning
collection off, erasing a source, editing the connection and a restored copy remove all three
records of that connection, and `bun run backup` leaves them out. Portable files carry none of them.

With 50 synthetic clients, some leaving and moving, following a reading took 3.4 ms at the median
and 4.9 ms at the 95th percentile, and 24 hours of readings left about 92 KB in the three tables on a
development machine. No real hardware or large network was measured.

### Reading a time window

The route returns events, coverage gaps, incidents and measurement failures of a period in one order:
by the latest moment each covers, with gaps still open first, so that the page limit does not cut what
is still going on. It states no cause and no relation between entries. Coverage is read from the
asked period and the last reading before it, so short gaps that ended earlier are not counted into an
entry of the period.

A later view of a past instant has to answer "unknown" unless the instant is inside a reading
stretch of the source. Inside one, the state of a client is what the latest event at or before the
instant says, within the sighting that spans it; a folded event is unstable between its first and
last time. Present consent, links and state are never applied backwards. Sightings and client events
are kept for 24 hours, so such a view cannot go further back than that for clients.

## Consequences

The events tab works with no integration and then lists incidents only. A client that leaves shows up
about two minutes later. A source whose readings are always incomplete records arrivals it has seen
before and access point changes, but no departures, and the screen says so. A network with more
unlinked clients than are kept is one of those sources. The migration adds three tables and invents
no history for existing data.
