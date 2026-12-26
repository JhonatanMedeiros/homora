# ADR 0077: Network traffic and speed-test history

**Status:** Accepted, including the SDK hook `prepareSpeedtestHistory` and the scope of the
individual consent. Implemented and tested with synthetic data. On 2026-12-25 traffic recording also
ran against a virtual OpenWrt and the speed-test history against Speedtest Tracker 1.15.3 with inserted results; no
hardware was used.

## Context

[ADR 0073](0073-network-observations.md) set the retention of aggregate traffic (one minute for a
day, five minutes through day seven, one hour through day 90), limited identifiable history to 24
hours and asked for the disk and load budget to be measured before storage was enabled.
[ADR 0075](0075-network-client-collection.md) added individual collection with consent, and the
OpenWrt adapter can sample interface byte counters. A speed test and a counter answer different
questions and must not be mixed.

## Decision

### Interface traffic

- **A separate choice, off by default.** A person turns recording on for one connection. It reads
  interface counters only and names no client, so it does not depend on individual consent.
  Stopping keeps the history until it expires; erasing is a separate, confirmed action.
- **One reading each 60 seconds**, at most one in flight per connection. Only a window between two
  comparable readings is stored. A restart, a counter reset, a device change, a window longer than
  150 seconds or a source that cannot say how long it has been up adds nothing, and the reason is
  shown. A repeated reading changes nothing.
- **The uptime must advance as much as the window**, within 10 seconds. One that advanced less is a
  restart; one that advanced more is another machine under the same interface names, such as a
  replacement router at the same address. The connected time of a client is held to the same rule.
  No stable identifier of the machine is read, so a replacement that started within 10 seconds of
  the one it replaced cannot be told apart.
- **Traffic belongs to the device, not to the logical interface.** Interfaces sharing a device are
  counted once, and a reset seen on any of them discards the window of the whole device. At most 16
  devices per connection, WAN ones first.
- **Each window is added to the three bucket sizes at once.** There is no roll-up job: expiry only
  deletes, in batches of 5,000 rows with a turn of the event loop between them. Buckets align to
  UTC, so a time zone changes only how they are labelled.
- **Each period reads one size.** 1 and 24 hours read the minute buckets, 7 days the five-minute ones
  (drawn in 15-minute points), 30 and 90 days the hourly ones.
- **Unknown is not zero.** A bucket holds bytes and the time they were measured over. An average
  rate is bytes over measured time; a time with no bucket is a gap in the chart.
- A connection edit keeps the history and compares nothing across it. History belongs to the
  connection and the device name, not to a router: if the connection is pointed at another router, or
  another one takes its address, the traffic of both stays in one series, with nothing marking the
  change, until it expires or is erased. Erasing on edit instead
  was considered and not chosen.
- A restored backup keeps the
  history and the choice to record; the time it was not running is a gap. Deleting the connection
  deletes its history.

### Traffic per client

- Only from sources that report a counter per client in their documented API: OpenWrt
  `iwinfo assoclist` (Wi-Fi stations of that router, seen from the access point, so what it sends
  is the client's download) and the Omada client list (`trafficDown`, `trafficUp`, `uptime`,
  documented from 6.2.0). Neither needs a new request or permission.
- It falls under the existing individual consent, as ADR 0073 lists client traffic there. The
  consent text now says so. **A connection whose collection was already on is not asked again**: it
  starts keeping client traffic with the first readings after the upgrade, although its consent was
  given to a text that did not mention it. Asking again was
  considered and not chosen: no released version has that collection.
- A difference is stored only between two readings of one association: the connected time must be
  reported and consistent. It is kept in 5-minute buckets for at most 24 hours and is erased when
  consent is withdrawn or erased or the connection changes. `bun run backup` leaves it out of the
  copy and rebuilds the copy (`VACUUM`), so it is not left in free pages either. Starting in restore
  mode erases it.
- It includes local traffic and is never presented as internet usage. Sources are never added
  together.

### Speed-test history

- **Read on demand and not stored.** Speedtest Tracker already keeps its history. A new optional
  registration hook, `prepareSpeedtestHistory`, reads one page of 25 results through the same
  restricted transport; the route is for the signed-in web interface only.
- At most the newest 400 pages (10,000 tests) are offered, whatever the service claims to keep. The
  period is asked of the service and checked again on what it answers.
- Only the identifier, status, time, download, upload, ping and jitter leave the adapter. The
  provider, server, result link and external IP address are never read into a value.
- Speed is in bit/s and latency in milliseconds, drawn apart. Only a completed test has values.

## Measured cost

Measured on 2026-12-24 with the storage functions of the backend over a file database, Bun 1.5.0,
on an AMD Ryzen 9 5900X. It does not include HTTP reads from a router or Controller, and it is not a
measurement on a Raspberry Pi, a NAS or an SD card.

**Interface traffic**, 100 simulated days with expiry at every reading (steady state of all three
sizes):

| Devices of one connection | Rows kept | Database growth | CPU per reading | Reading p95 / p99 | Written to the log per reading |
| ------------------------- | --------- | --------------- | --------------- | ----------------- | ------------------------------ |
| 4                         | 22,476    | 1.5 MiB         | 0.9 ms          | 0.8 / 1.4 ms      | 31 KiB (about 43 MiB a day)    |
| 16 (the cap)              | 89,904    | 6.1 MiB         | 2.5 ms          | 2.9 / 3.9 ms      | 45 KiB (about 64 MiB a day)    |

Reading a period took at most 5 ms at p95, listing the sources with 90 days of history 4 ms, and
expiring a full history after a long stop ran in 18 batches of at most 66 ms each.

The key of the bucket table starts with resolution and time for that last column. With the key
starting at connection and device, plus a separate expiry index, the same 16 devices wrote 189 KiB
per reading (about 265 MiB a day), which matters on an SD card.

**50 simulated clients**, 48 hours, with and without roaming between four access points every two
hours:

| Measure                        | Sightings (existed before) | Client traffic (added)                     |
| ------------------------------ | -------------------------- | ------------------------------------------ |
| CPU per reading                | 6.6 ms                     | 5.6 ms                                     |
| p95 per reading                | 7.5 ms                     | 6.5 ms                                     |
| Database growth, 24 hours kept | 0.07 to 0.2 MiB            | 0.8 to 0.9 MiB                             |
| Written to the log per reading | 12 KiB                     | 97 KiB more (110 KiB, about 155 MiB a day) |

Ranking the consumers of 24 hours took at most 7 ms. Client traffic is the largest writer: every
client gets a row in each 5-minute bucket, under a key that starts with its sighting.

**Rare slow writes.** The accelerated runs saw single writes of up to 1.6 s. The same 30,000 readings
took at most 148 ms waiting for the disk and 55 ms without (`synchronous=OFF`), with an equal median:
they are disk synchronizations under a load about a thousand times the real one. A slow disk can
still stall one reading a few hundred milliseconds.

Recording is therefore affordable on this machine, and stays off until a person turns it on.

## Consequences

- Recording costs disk only for connections where someone turned it on, and the cost is bounded by
  the device cap and the retention.
- A Speedtest Tracker that is offline shows no history, and Homora cannot outlive its retention.
- Zone-less times from Speedtest Tracker are read as UTC, the default of its `APP_TIMEZONE`. An
  instance set to another zone that also omits the zoned time shows shifted times.
- Validation on a real router, Controller and Speedtest Tracker is still pending.
