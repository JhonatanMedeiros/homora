# ADR 0074: Network devices

**Status:** Accepted. Registration by hand, the device screens and the storage for source readings
are implemented. A collector came later, in [ADR 0075](0075-network-client-collection.md); consent
can be turned on only for a connection type that can collect.

## Context

People want to know what is on their network and keep notes about it. Addresses move, Wi-Fi
clients rotate hardware addresses, two sources can disagree and a source can disappear. The
inventory ([ADR 0056](0056-physical-inventory.md)) already holds equipment, planned addresses and
monitor links, and [ADR 0073](0073-network-observations.md) sets the rules for individual data.

## Decision

- **A device is inventory equipment with a network profile.** `inventory_devices` holds the icon,
  tags, connection type, typed hardware addresses and confirmed host, one row per asset. Name,
  notes, services, probes and planned addresses stay where the inventory records them. There is no
  second device list.
- **Sources are separate and temporal.** `inventory_device_sources` holds consent and a generation
  per connection. `inventory_device_sightings` holds intervals: what one item of one source said,
  from first to last seen, valid for two collection intervals. A changed fact ends the interval and
  starts another.
- **One door for collectors.** `recordSightings` in the inventory module takes a normalized batch.
  It checks consent and generation on every batch. An item is recognized only by
  `(connection, externalId)`. A missing item changes nothing.
- **People link.** A sighting belongs to no device until a person says so. Address, name and
  hardware address never merge or link records. Shared addresses within one network, shared stable
  hardware addresses and disagreeing readings are reported as conflicts.
- **State is derived on read.** Online needs a current reading with presence or a current
  availability check. A lease without presence is not presence, and a current one is not out of
  date either. Expired evidence is out of date, not offline. A source that sees a device whose
  check fails leaves it unknown. A source without consent, or edited since it was read, decides
  neither state nor conflicts, though what it said stays on the sheet.
- **A reported access point.** Once a person says which record an access point is
  ([ADR 0079](0079-network-topology.md)), a current reading that states it connected or disconnected
  counts as evidence about that record, named as the source's. An old or failed reading, one that
  does not list it and any other state count for nothing. A report of disconnected that another
  source or a passing check contradicts leaves the state unknown, as a conflict.
- **The icon.** The one a person chose; without it, what the record says it is, from a starter
  category or an identified access point; otherwise its recorded connection type. Never a name or a
  maker, and never the networking category, which every new device starts in.
- **Consent.** Off by default, per connection. Editing the connection turns it off and starts a new
  generation, even for a change of name. Deleting the connection deletes consent and sightings in
  the same statement, by foreign key. `scripts/backup.mjs` clears consent in the copy, and so does
  a start with `HOMORA_ALERT_RESTORE_MODE=true`.
- **Retention.** Ended intervals and unlinked items unseen for 24 hours are deleted. The latest
  open interval of a linked device is kept, so its sheet can say when it was last observed. This is
  the one exception to the 24-hour limit of ADR 0073, and a person can erase it at any time.
  Archiving the record unlinks its open intervals in the same transaction, because its sheet can no longer be opened to erase or unlink them. Unlinking it starts 24 hours in the waiting list, counted from the unlink, so it can be linked to
  the right device; the observation keeps its own time.
- **Privacy.** A record registered as a device is not listed, read or proposed on over MCP.
  Equipment that only gained a profile stays visible as before. Audit entries name a record or a
  connection, never an address or a hardware identifier. Nothing here reaches the public status
  page, device routes, TV mode, widgets or notifications.
- **Portability.** The inventory section of a portable file carries typed profiles only. A file
  with devices uses format version 14; without them it stays 13. Sightings and consent never
  travel. A record already in the installation receives no profile; the import names the ones whose
  stored profile differs from the file.

## Consequences

The screens work with no controller. A collector needs an adapter and its connection type
registered as able to collect; the storage described above does not change. Records created for
network devices also appear in the inventory lists and counts. An older release cannot open the
migrated database or import a version 14 file. A database copied by hand, without the backup
script or the restore flag, keeps its consent. Real controllers were not used to validate this;
synthetic data was.
