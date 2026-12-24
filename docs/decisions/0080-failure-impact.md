# ADR 0080: Failure impact with evidence

**Status:** Proposed; the rules that name a cause, and using undated links for past incidents, need
maintainer review. Implemented and tested with synthetic data only.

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
  start of the failures. A public reference concerns public targets; a private one concerns every
  target Homora checks itself. Agent-fed monitors and heartbeats are left out.
- **Failing dependency or equipment:** something upstream that was already failing, by its own
  incident or by the equipment's indicator, when what rests on it failed. The furthest one is named.
  Records that form a loop name one of them and say the direction is unknown.
- **Shared equipment:** with no failing indicator, two or more monitors resting on it must have
  started failing within 5 minutes. It is never more than possible.

A held check is not an outage: it counts only towards lost connectivity, never as proof that
something else is down. Cables, subnet membership and anything a source only observed have no
confirmed direction and are not used. Two failures that merely overlap are not tied.

A cause is **probable** only with direct evidence, nothing against it and nothing unknown about it,
and otherwise **possible**. Evidence against is a reference, indicator or neighbour that answered and
did not fail in the 5 minutes after the failures began, or, for what is still failing, a reference
that is answering again. A stale reference or indicator is never evidence about now.

While the measurement guard holds failures back, no incident is opened for them. The report does not
guess at them: it says failures are held and never reports that nothing is failing.

### The past

For an incident that is over, a relation is used only when its record shows it held at the start:
dependencies recorded by then, hosting unchanged since then and manual links whose interval covers
it. Links between a record and a monitor keep no date. Leaving them out would drop the way to the
equipment from every past incident, so they are used, marked undated, and the cause stays possible.
Reference marks and addresses are read as they are now, and the report says so. For an ongoing
incident the current records hold.

### Bounds and privacy

200 failing monitors, 8 relations in depth, 10 causes and 50 entries per list; what is left out is
said. Loops end at a visited set.

The route is for the signed-in web interface only. It carries no address or hardware identifier and
is not added to MCP, public status, device routes, TV mode, widgets or notifications. It writes
nothing: no alert is muted or grouped and no incident or state changes.

### A later device view

A node is a key, a type, a name, a state and the identifiers to open it (`serviceId`, `assetUid`),
and a step is a relation and a key. A device contract can carry that shape for the services a phone
already sees. Sending equipment names to a phone is a separate decision, because
[ADR 0056](0056-physical-inventory.md) exposes nothing of the inventory to devices.

## Consequences

It works with no integration, Proxmox or AI, and is only as good as what was recorded: with no
reference, dependency or link it lists failures and names no cause. There is no migration and no
portable format change. Access point states reported by a controller are not used as evidence. Real
networks and screen readers were not used to validate this.
