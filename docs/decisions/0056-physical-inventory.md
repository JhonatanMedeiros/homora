# ADR 0056: Physical inventory

Status: accepted ([issue #516](https://github.com/JhonatanMedeiros/homora/issues/516)).

Homora records physical equipment and what surrounds it: parts, racks, addresses, energy and diagrams. It must work
without Proxmox, an integration or an AI agent, and must never act on hardware or a network.

- **Its own records.** Inventory is separate from cards and monitors; links between them are explicit and removable.
  Nothing is converted on upgrade. Records are named outside the database by random ids, never row ids.
- **History is kept.** Installations are dated intervals. Archiving releases rack units and addresses, keeps installed
  parts in the archived equipment and reclaims nothing on restore without being asked.
- **Sources suggest, people decide.** Proxmox and Beszel data is read on demand and stored only after confirmation,
  including that the thing is physical. A source never overwrites typed values on its own.
- **Recorded is not observed.** Addresses, diagram lines and energy estimates are labeled as what a person wrote.
  Only monitor status on a linked record is observed. Meter readings are kept apart from estimates.
- **One tariff per currency** for the installation, with effective dates.
- **Agents get an allowlist.** `inventory:read` returns reference, name, category, manufacturer, model, lifecycle,
  installed parts and, with the monitor's own scope, availability. `inventory:propose` creates reviewed proposals for
  basic records and monitor links. Both scopes are granted only by a person; approval is never automatic or batched.
- **Portability is opt-in** (configuration format version 11; version 13 since #519, which adds the out-of-use periods, and 14 only when the file holds network devices, [ADR 0074](0074-network-devices.md)). Imports add and reuse, never overwrite, and bind a
  monitor only on a name and address match. A database backup is the complete copy.

Consequences: rolling back the upgrade means restoring the earlier backup with the earlier image; labels must be
reprinted when the address or the record references change.
