# ADR 0081: Network summary on phone and watch

**Status:** Proposed; what a device token may learn about the network needs maintainer review.
Implemented and tested with synthetic data only. No physical phone or watch was used.

## Context

People want to see on a phone or watch whether the network answers. The network view also holds
devices, clients, traffic and events, which name people's equipment. A device token is meant to be
carried around and shown on surfaces anyone nearby can read, and
[ADR 0056](0056-physical-inventory.md) exposes nothing of the inventory to devices.

## Decision

- **Only connectivity references** ([ADR 0059](0059-connectivity-references.md)), which work with no
  integration. They are added up by kind, `external` and `local`, matching the web widget.
- **Counts, state and times.** For each kind: state, how many references there are and how many
  answer, the newest check, since when all of them fail and whether a check is overdue. No probe
  name, id, address or latency, and nothing of the inventory, clients, traffic or events.
- **Inside the status answer.** The optional `network` field and the `network` feature of
  `GET /api/device/status` are additions to version 1 of the contract. No new route or permission:
  every device token receives it. An older app ignores it. The field is absent on an older server and
  has no links when no reference was marked, so an app can tell the two apart.
- **Only current answers are evidence.** A kind is `down` only when every reference of it fails now,
  and `ok` only when every one outside maintenance answered well now; an old, held or missing answer
  is never healthy. The apps show no state once their own answer is
  old or the latest read failed, as they already do for numbers.
- **Surfaces.** A card and a detail screen on the phone, a new home-screen widget and a new watch
  tile. Both are opt-in, so widgets and tiles already placed do not change.

## Consequences

A leaked token additionally tells whether the marked references answer and since when. Individual
devices and access points stay on the web; sending them to a phone would be a separate decision.
