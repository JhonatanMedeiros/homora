# ADR 0073: Network observations and individual collection

**Status:** Accepted. The backend has an internal reading contract and tests. No collector,
database change, route or dashboard is enabled by this decision. Storage for individual devices,
consent and the device screens came later, in [ADR 0074](0074-network-devices.md), and a collector
of individual clients in [ADR 0075](0075-network-client-collection.md). Stored traffic and the measured
cost of its retention came in [ADR 0077](0077-network-traffic-history.md).

## Context

An address can stay reserved after a device leaves the network. A disconnected controller
can make all clients disappear from a response. A speed test and a WAN counter can both
produce a number in bits per second but answer different questions.

| Existing owner                     | Evidence to reuse                                                | Limit                                                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Monitoring, probes and uptime      | Operator-selected connectivity references and their observations | Preserve [ADR 0059](0059-connectivity-references.md). A held failure stays unknown. Never add implicit probe targets. |
| Monitoring, incident investigation | Incident windows, facts and hypotheses                           | Use only relationships confirmed at the time. Preserve independent alerts.                                            |
| Inventory, IPAM and source links   | Equipment, assigned addresses, VLANs and approved links          | An address or DHCP lease does not establish presence. Existing links do not preserve past assignments.                |
| Integrations, observation cache    | One in-flight request per connection and invalidation on change  | Cached data still needs current authorization. An aggregate client count grants no individual access.                 |

## Decision

The backend owns the policy in `modules/integrations/network-observation.ts`.
`readNetworkObservation` is not exported from the module index and has no route, collector or
table. Adapters must normalize vendor data before the reader sees it. The server object supplies
`connectionId`, `generation`, `intervalSeconds` for each supported metric and
`individualCollection`. The reader has no site field: a destination, site or revocation change is
a new generation, and a mismatched connection or generation is unknown. External vendor keys stay
in the adapter, scoped to that connection and generation, and never enter the reader. Use local
numeric identifiers.

Each measurement carries its observation time in Unix milliseconds, coverage and unit. Record
the measurement time separately from the cache fetch time. Preserve a measured zero. A partial
reading is returned unchanged and is not a total. Use `periodicEvidenceFreshness`: a reading
stays fresh for at most twice its configured interval. A missing source, a schema failure and a
timestamp after evaluation are unknown and the result does not copy the input. An unsupported
metric and a disabled individual metric return status only. A stale result may include
`observedAt` and includes neither the value nor a client id. No raw input or parser errors leave
the reader.

Distinguish client count, ping in milliseconds, speed-test bit/s and WAN bit/s. A speed-test
interval does not enable `wan`. The reader accepts one already computed `wan` value in bit/s
over `windowMs` and one `clientTraffic` integer byte count over `windowMs`. It does not pair
counters, name an interface or detect a reset. A future collector must do that before calling
the reader: two valid counters, the same interface, direction and generation, and no reset, gap
or invalid window. Signal in dBm and client traffic require `individualCollection` to be exactly
true on this connection. Omitted and false stay disabled. Never add traffic measured at multiple
points along the same path.

## Collection and removal

Before any individual request, check consent, off by default. Check it again on every read,
including a value that was cached. `createObservationCache` returns a stored payload on a hit
and does not call this reader, so individual metrics must not be placed in that cache. Connection
edits and `invalidateConnection` already drop the existing aggregate cache. A later individual
cache has to miss when consent or generation changes.

The HTTP delete commits the connection row and then invalidates caches. Proposal approval
publishes `connection.deleted` after the review write; that event drops the integration cache
and retires a capacity source. Neither path stores a network observation. Cascade removes
`inventory_source_links` with the connection row, inside the delete. A future store has to erase
derived identifiers, readings, rankings and events in that same delete transaction. A subscriber
that runs only after commit can leave rows behind. Keep equipment, manual addresses, services
and monitor history. Closing a mistaken association, while the connection remains, ends a
validity interval in a new table. Deleting the only current row is not that history.

Keep identifiers, credentials and response bodies out of logs, MCP, public status, device
payloads, TV mode, widget snapshots and notifications. A future authenticated web route must
define a separate allowlisted response. Render external names as text. Preserve existing TLS,
destination and transport rules.

## SQLite migration and limits

Leave the schema and portable format unchanged until a persistent consumer exists. The reader
tests cover a measured zero, expiry after two intervals, a missing, replaced or future source,
rejected fields, a speed test that does not grant WAN, and consent on an individual reading.
Upgrade and old-export tests cover the inventory and portable file that exist today. They do not
cover a network-observation table, because that migration is not written.

Introduce additive, versioned migrations for connection policy, temporal links and time buckets
with indexes for expiry and connection-scoped deletion. Do not add consent, client metrics or
validity intervals to `inventory_source_links` or `service_observation_history`. The link table
loses its row on unlink and on connection delete. Monitor history is retained for 30 days and
feeds uptime and public status. Network samples must not become service observations. Existing
connections start with individual collection disabled. Do not infer past validity from current
links. Reject overlapping assignments for the same source key in a transaction. Test upgrade with
populated databases and restoration of older exports before enabling storage.

Portable files retain their existing inventory rules and carry no new observation history,
consent or client keys. Full backups may contain old personal data. A restored copy must require
fresh authorization before individual collection resumes. Restore does not turn the flag on.
Deletion cannot rewrite old backups.

Initial limits for a pilot, subject to measurement on the target hardware:

- Share a collection per source. Start with 60 seconds for inventory and 15–60 seconds for
  supported counters, respecting vendor limits and backoff. Keep faster samples in memory only.
- Retain identifiable history for at most 24 hours. For aggregate traffic keep minute buckets for
  day one, five-minute buckets through day seven and hourly buckets through day 90. Record
  expected and received samples. Monitor history keeps its existing 30-day policy.
- Bound page counts, response sizes and maintenance work per cycle. Yield between expiry batches.
  Measure disk including WAL and backups, write stalls and probe delays before setting capacity.

## Consequences

The overview can reuse probes without requiring any controller. A source with only aggregate
access cannot populate a device ranking. Live validation of APs, counters, retention costs and
restore-time consent remains necessary before advertising support.
