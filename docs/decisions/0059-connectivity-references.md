# ADR 0059: Hold alerts when Homora itself loses connectivity

Status: accepted.

## Context

When the machine running Homora loses its route to the internet, every public target fails at once.
Each one opens an incident and sends an alert, even though the services themselves may be fine. A
private target on the LAN can fail for a real reason at the same time, and that failure must still
be reported. Homora must not invent a target to measure its own path, and an installation that
marks nothing must keep today's behavior, including making no extra outbound connection.

## Decision

A **connectivity reference** is a probe the operator marks. The flag is `monitors.connectivity_reference`,
off for every existing row. It is not part of the monitoring signature and it is not written by
imports or agent proposals. Only a probe that Homora checks itself can be a reference. A card, a
heartbeat and an agent-fed probe cannot. With no reference marked, the engine checks exactly what
it checks today.

References are grouped by the address Homora dials. An address `isPrivateHost` treats as local is
a private reference; any other address is a public reference. The two kinds are independent:

- A public target is held when every marked public reference is unavailable, or when every marked
  private reference is unavailable.
- A private target is held only when every marked private reference is unavailable. A public
  reference never holds it.
- A kind with no marked reference does not hold anything. One healthy reference of a kind keeps
  that kind from holding.
- Unavailable means the reference's own check status is `unavailable`. Unknown, blocked,
  maintenance and not-yet-checked do not hold.
- A reference is never held, even when another reference is down.

Agent-fed monitors, heartbeats, manual incidents and integration measurements are never gated.

Before a held failure is recorded, the cycle reads the newest result of each reference that
applies. If that result is missing, older than one check interval of the reference, or older than
the failing check, the cycle runs that reference once and reuses the result for the rest of the
cycle. A reference is checked at most once extra per cycle, including when several monitors fail
together.

A held failure is stored as `unknown` with reason `connectivity-lost`. It does not advance the
failure counter, open or notify an incident, or count in uptime. An incident that was already open
stays open and recovers on the next real success. History shows the unknown reason. The public
status page shows unknown and never an outage; the public payload still carries no failure reason.

The systemic-failure log says when failures are held because a reference is down.

## Consequences

An operator who wants the hold marks a probe, for example one aimed at an address they already
monitor. Nothing is probed on their behalf. Heartbeats stay on their own schedule and can neither
be references nor be held. Upgrading adds the column with the default off and keeps every monitor,
setting and history row. A backup keeps the flag because it is an ordinary column of the database.
