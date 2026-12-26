# ADR 0075: Network client collection

**Status:** Accepted, including the SDK hook. Implemented for TP-Link Omada and, with the transport
of [ADR 0076](0076-ubus-read-transport.md), for OpenWrt; tested with synthetic data. On 2026-12-25 also
run against a virtual OpenWrt and a virtual Omada Controller with no clients; no hardware was used.

## Context

[ADR 0074](0074-network-devices.md) built the storage and the consent for individual devices and
left the collector out. People want to see which wireless clients each access point has, on which
band and with what signal. [ADR 0073](0073-network-observations.md) requires consent before any
individual request and keeps individual data out of caches, logs, MCP, public status, TV mode,
widgets and notifications.

## Decision

- **One new registration hook, `prepareNetworkClients`.** A code adapter may return
  `collectClients(config)`, which reads through the same restricted transport and session as its
  other reads and returns a normalized reading: clients, access points and the gaps in its
  coverage. The host has no service-specific branch: a connection can collect when its type has the
  hook. The aggregate summary and its widgets do not change.
- **One collector, in the inventory module.** It reads every consented connection each 60 seconds,
  and once when consent is turned on. There is at most one read per connection at a time. Consent
  is checked before the read; `recordSightings` checks consent and generation again, so a
  withdrawal or a connection edit during a read stores nothing. Nothing goes through the
  observation cache. A connection paused after an error is not asked.
- **Bounds.** Omada reads at most 10 pages of 100 clients, one after another. At most 1,000 clients
  are recorded per reading and 500 unlinked items are kept per connection. Passing a bound is
  reported as a gap, never silently.
- **Band and access point are facts; signal is a measurement.** A change of access point or between two known bands
  ends the sighting interval and starts another, like a change of address. An unknown band does not
  split an interval: the last known band is retained, and a later known band fills an unknown one.
  When another fact changes, the new interval uses the current band, even when unknown. An access point is
  identified by its key, so renaming it starts no interval. Signal and the access point's name are
  updated in place with the latest value, so they have no history.
- **The last reading is stored beside the consent.** It holds the time, the gaps, totals and, per
  access point, the client count per band. It names no client. Counts are computed from the whole
  reading, so they stay correct when the unlinked limit leaves rows out. A failed attempt keeps the
  previous reading with its own time and records a fixed reason, never the source's text. Turning
  collection off, editing the connection and a restored backup copy clear it.
- **No inference.** The Wi-Fi view lists only clients in the latest reading of each source. A client
  that is missing has no state: no roaming, departure or disconnection is concluded from it, and
  nothing links the same hardware address seen by two sources. The events tab does record that a
  client is no longer listed, under the conditions of [ADR 0078](0078-network-events.md); the Wi-Fi
  and device views are unchanged.

## Consequences

A source that lists clients can be added by implementing the hook. The collector adds one client
list read and one device list read per consented connection per minute. A Controller that records no
client history returns an empty list, which is shown as unknown, not as zero. Sightings gain five
nullable columns and the source row one; the migration is additive and existing readings keep their
values. An older release cannot open the migrated database.
