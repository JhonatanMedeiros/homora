# ADR 0080: Failure impact with evidence

**Status:** Proposed; the rules that name a cause need maintainer review. Implemented and tested with
synthetic data only.

## Context

When several things fail at once, people want to know what they may have in common. Homora already
records incidents, checks held because its own connectivity was lost
([ADR 0059](0059-connectivity-references.md)), service dependencies, the services linked to a record,
what a device runs on and manual links ([ADR 0079](0079-network-topology.md)). The incident
investigation only lists incidents that overlap in time, and says that overlap is not causation. A
second dependency graph or incident store would drift from these.

[ADR 0073](0073-network-observations.md) allows only relationships confirmed at the time, and asks
that independent alerts be preserved.

## Decision

`GET /api/inventory/impact` answers for what is failing now, or for one automatic incident. It is
computed on each read and stores nothing.

### What may be named

Every cause is an inference, marked `inferred`, and carries its supporting evidence, the evidence
against it and what is not known.

- **Internet or local network:** only when a connectivity reference of that kind failed around the
  start of the failures and had not answered again before it. A public reference concerns public
  targets; a private one concerns every target Homora checks itself. Agent-fed monitors and
  heartbeats are left out.
- **Failing dependency or equipment:** something upstream that was already failing, by its own
  incident or by the equipment's indicator, when what rests on it failed. The furthest one is named.
  Records that form a loop name one of them and say the direction is unknown. Checks are periodic, so
  one first seen failing up to 5 minutes later, with no answer in between, is named but only ever
  possible; one that had recovered, or answered in between, is not named. The same holds against
  anything failing on the way to it: what failed after that cannot have reached it through there.
- **Shared equipment:** with no failing indicator, two or more monitors resting on it must have
  started failing within 5 minutes. It is never more than possible.

A held check is not an outage: it counts only towards lost connectivity, never as proof that
something else is down. Cables, subnet membership and anything a source only observed have no
confirmed direction and are not used. Two failures that merely overlap are not tied.

A cause is **probable** only with direct evidence, nothing against it and nothing unknown about it,
and otherwise **possible**. Evidence against is a reference, indicator or neighbour that answered and
did not fail in the 5 minutes after the failures began, a reference that answered later while
everything it would explain was still failing, or one that is answering again. A stale reference or
indicator is never evidence about now.

While the measurement guard holds failures back, no incident is opened for them. The report does not
guess at them: it says failures are held and never reports that nothing is failing. It does not
report that either while a check or a reference is stale.

### When a relation holds

A relation is used only when its record shows it held when the failure began, or when the incident
asked about began: dependencies and links recorded by then and hosting unchanged since then. This
applies to open and closed incidents alike. For one still open, a relation removed since is not used.

Links between a record and a monitor, and the choice of indicator, are dated from this version on
(`linked_at`, `primary_since`), and so is hosting (`host_since`), so that editing anything else about a
device does not move it. Older rows keep no date and are not backfilled.
[ADR 0073](0073-network-observations.md) says not to infer past validity from current links, so an
undated row only says how things are now: it is used for what is failing now and for an incident still
open, marked undated, and the cause stays possible. It is not used for an incident that is over. Leaving
it out everywhere would drop the way to the equipment for existing installations; the price of this
rule is that such a cause is no longer named once the incident ends. An older hosting row is bounded by the last edit of the profile. A portable file
carries no dates: what it brings is dated at import.

Reference marks and addresses are read as they are now, and the report says so.

### Bounds and privacy

200 failing monitors, 8 relations in depth, 10 causes and 50 entries per list; what is left out is
said. No more held histories are read than failures are examined, and manual incidents are left out
before the incident limit applies. Loops end at a visited set.

The route is for the signed-in web interface only. It carries no address or hardware identifier and
is not added to public status, device routes, TV mode, widgets or notifications. Agents get a
narrower projection of it, without names, under [ADR 0082](0082-network-queries-for-agents.md). It writes
nothing: no alert is muted or grouped and no incident or state changes.

### A later device view

A node is a key, a type, a name, a state and the identifiers to open it (`serviceId`, `assetUid`),
and a step is a relation and a key. A device contract can carry that shape for the services a phone
already sees. Sending equipment names to a phone is a separate decision, because
[ADR 0056](0056-physical-inventory.md) exposes nothing of the inventory to devices.

## Consequences

It works with no integration, Proxmox or AI, and is only as good as what was recorded: with no
reference, dependency or link it lists failures and names no cause. The migration adds three nullable
date columns; there is no portable format change. Access point states reported by a controller are not used as evidence. Real
networks and screen readers were not used to validate this.
