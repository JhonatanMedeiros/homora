# ADR 0053: Native passive heartbeats

Status: proposed with implementation in progress.

A scheduled job can report its outcome to Homora without an integration or an agent. Unlike an
active probe, a heartbeat has no check observations from which the existing uptime calculation can
be derived. A missing first report must still become an incident.

Each heartbeat owns a monitor identity, schedule, credential hash, generation and independent
occurrences and runs. The server receives authenticated events and advances deadlines transactionally;
causal timestamps order events but receipt time determines whether a deadline was met. A single
automatic incident represents all active missed, failed and overdue-run conditions. The detailed
rules for overlapping windows, maintenance and older events are recorded in the
[implementation plan](../maintainers/heartbeat-plan.md).

This decision narrows [ADR 0044](0044-incident-updates-and-manual-incidents.md): an administrator can
resolve a heartbeat's automatic incident while conditions remain active. The real status stays
failing, the episode remains recorded, and the same episode does not reopen or send a recovery alert
until the underlying conditions clear. This does not change resolution of probe incidents. A start
event never resolves a condition.

Tokens are generated per heartbeat, stored only as hashes, and returned once on creation or rotation.
Portable configuration excludes tokens and operational history and imports paused and private.
SQLite backups retain hashes and operational state. Public, device, widget and MCP projections expose
only the information appropriate to their audience. Existing uptime percentages remain unavailable
for heartbeats; no synthetic probe observations are created.

A heartbeat may be associated with a service card, but the two remain independent monitors. Deleting
the service clears the association and keeps the heartbeat. Portable exports use the service group
and URL; imports warn and leave it unlinked when the match is missing or ambiguous. The decision and
implementation must be reviewed against the plan and validated before completion.
