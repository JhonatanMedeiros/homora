# Heartbeats

A heartbeat monitors a job that reports to Homora, such as a backup or a scheduled script. It works
without an integration, Proxmox or an agent. Open **Heartbeats**, add a name and a schedule, and
save the token shown once. Rotate the token if it is lost; rotation immediately invalidates the old
one. A heartbeat starts private and can be opted into the public status page.

Choose a fixed interval and its anchor, a list of daily times, or a five-field cron expression. Daily
and cron schedules use an IANA time zone, such as `America/Sao_Paulo`. Cron fields are minute, hour,
day of month, month and weekday (Sunday is 0); lists, ranges and steps are accepted. When both day
fields are restricted, either may match. An interval is a fixed duration, not a calendar day.
Preview the next five scheduled times and deadlines before saving. A nonexistent local time during a
time-zone change is skipped; a repeated local time occurs twice, once at each UTC offset.

Tolerance is added to each scheduled time to make its deadline. A signal at the deadline is on
time; one received after it is late. The first deadline can open an incident even if no signal has
ever arrived. The scheduler reconciles persisted deadlines after restart, so confirmation can appear
after the deadline. Each occurrence accepts from the midpoint between it and the preceding occurrence;
the first accepts from activation. When windows overlap, one event satisfies the eligible unsatisfied
occurrence closest to its receipt time; a tie chooses the earlier occurrence. A single event never
satisfies two occurrences. An event outside an eligible window does not rewrite an expired one.

![Heartbeats for scheduled jobs](../screenshots/heartbeats.png)

## Send an event

Send a JSON `POST` to `/api/heartbeats/<id>/events` with `Authorization: Bearer <token>` and
`Content-Type: application/json`. The ID and a sample request appear when the token is created.
Keep tokens in a secret store or protected environment variable; do not put them in URLs, shell
history, messages, logs or configuration exports. Use HTTPS when the connection leaves a trusted
local host. This feature does not make exposing Homora to the Internet secure.

The body contains:

- `type`: `start`, `success`, `failure` or `signal`. A signal is a successful result without a run.
- `eventId`: a unique identifier for **this event**, 1–128 letters, digits, `.`, `_`, `:` or `-`.
  Retry an uncertain delivery with the same ID and body; reusing an ID with different content is a
  conflict. Deduplication lasts while the event is retained, at most 30 days and 10,000 events per
  heartbeat; high volume can shorten it.
- `runId`: an identifier in the same format, required for `start` and optional for a result. Use a
  different run ID for each concurrent execution and the same one for that run's start and result.
  A result for an unknown run conflicts. A later success for a failed run is an explicit correction;
  it cannot clear another run's failure or timeout. A distinct second completion of a successful run
  conflicts. An event without a run ID is a standalone result; `signal` cannot have a run ID.
- `occurredAt` (optional): event time in Unix epoch milliseconds. Supply it when delivery can be
  reordered. Older events in the same run or standalone stream are recorded as stale and do not
  change state. At equal explicit times, success/signal wins over failure, which wins over start.
  Omitted times use receipt order; Homora cannot detect an event's original age without a supplied
  time. Times more than five minutes ahead are rejected, and times over 30 days old do not change
  state. The server's receipt time, not the supplied time, determines whether a deadline was met.
- `message` (optional): plain text of at most 500 characters, without control characters. It is
  visible to the administrator in event history. Do not put secrets or personal data in it.

Configure a maximum execution time to use `start`. It creates a separate timer for that run; it does
not satisfy a schedule or recover an incident. A timely failure counts as a reported occurrence but
opens a failure condition. A later eligible success clears the applicable condition and earlier
missed deadlines only when no newer condition supersedes it. One automatic incident represents all
active conditions; it recovers only when none remain. Manual resolution closes the incident record
without clearing conditions or claiming recovery. A later new failure after the episode has actually
recovered can open another incident. The list counts retained reported and missed opportunities;
reported includes both successes and failures. Open windows count only already opened, unreported opportunities in the current schedule generation; the next scheduled time can be later.
These counts are not an uptime percentage or SLA.

## Associate a service

A heartbeat can optionally be associated with an existing service when it is created or edited.
The service card shows its associated heartbeat states separately from its own check; one does not
change the other. A card shows up to three names and a count of any remaining heartbeats, with a link
to the complete list. A phone or watch shows the associated service when it is present in the device
snapshot. Deleting the service removes the association and leaves the heartbeat and its history
intact.

The portable export identifies a linked service by its group and URL, never by a local ID. Import
links it only when exactly one matching service exists or is created by the import. If it is missing
or ambiguous, the preview warns and the heartbeat is imported without an association.

## Maintenance, history and transfers

During maintenance, events are kept as history but do not change health or send alerts. Existing
conditions stay visible. Overlapping or touching windows are treated as one; after the window ends,
the next scheduled occurrence and its full tolerance form a new deadline. Open run timers are paused
for the window, including when the schedule is edited during maintenance. Pausing the heartbeat
also pauses open run timers; resuming creates a new schedule and rejects events while paused.
Events show whether they were stale or received during maintenance. History is
bounded; cleared event and run history is pruned after 30 days, and event history also has the
10,000-event limit. Active conditions and incidents are not removed by this pruning.

Configuration export includes schedules but excludes tokens, messages, execution history,
incidents, maintenance and public visibility. Import is additive: a heartbeat with the same name is
skipped, and a new one starts paused and private without a token. Rotate its token before resuming.
A [database backup](import-export-backup.md) is different: it retains the token verifier and state,
so existing tokens work after restoring the same installation. Protect the backup; avoid running two
restored copies at once because both could receive the same events.

The phone and watch can display a bounded, read-only summary. Agents with `probes:read` can use
`list_heartbeats`; it returns state and timing only, never tokens, event messages or run IDs. Public
and device views do not receive the schedule or credentials. Heartbeats have no fabricated uptime
percentage: an absence of probe samples is not a 100% availability measurement.
