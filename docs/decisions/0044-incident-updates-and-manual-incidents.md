# ADR 0044: Incident updates and manual incidents

**Status:** Accepted (reviewed 2026-12-02, issue #443)

## Context

An incident is a machine record: `service_incidents` holds a period of consecutive failed checks of one monitor,
opened and closed only by the monitor ([ADR 0024](0024-incidents-and-alert-thresholds.md)). The operator cannot write
what is happening, cannot announce a problem the checks do not see (an ISP outage, a move that ran long), and the
public status page ([ADR 0006](0006-public-read-only-status-page.md)) can only say that something happened.

Issue #443 already decides that operators can add **updates** to any incident, with the phases `investigating`,
`identified`, `monitoring` and `resolved`, and can **open incidents by hand**. This record settles the rest.

What the code does today, and what this design must not break:

- `service_incidents.service_id` references `monitors`, so incidents exist for cards and probes alike.
  `measurement_incidents` (Homora could not measure) is separate and stays untouched.
- The monitor resumes its streak from "the open incident of this monitor" (`openOf` in
  `monitoring/incidents.ts`), and rebuilds incidents from history only while the table is empty.
- The same table feeds many readers: the banner numbers (`overview`: incidents per week, mean recovery time, longest
  clean stretch), `open()` (one open incident per monitor, which drives the card state), the service incident list,
  the recent-incidents widget (`widget-monitoring/store.ts`), evidence and investigation
  (`incident-investigation.ts`, `operational-summary.ts`), MCP (`list_incidents`, `get_incident`, the open count in
  `operational-tools.ts`), the device timeline (`/api/device/incidents`) and the public page.
- Uptime and the SLA percentage are computed from stored checks, not from incidents. Maintenance
  ([ADR 0012](0012-check-types-and-maintenance.md)) is excluded by recording its checks as `unknown`, which uptime,
  incidents and alerts already ignore.
- Notifications come from their own transition tracker over checks, not from incidents
  ([ADR 0005](0005-status-transition-notifications.md)); the inbox records the incident store's transitions.
- Agents have `incidents:read` and `incidents:propose`; the latter today only proposes acknowledgements, reviewed by a
  person ([ADR 0002](0002-governed-agent-proposals.md), [ADR 0014](0014-mcp-agent-proposal-boundaries.md)).
- Configuration export carries no incidents and no maintenance windows: the `transfer/` modules never read them.

## Decision

### 1. Model

- **`service_incidents.origin`**: `text NOT NULL DEFAULT 'automatic'`, either `automatic` or `manual`. Adding a column
  with a default is a plain `ALTER TABLE`, so every existing row becomes `automatic` without rewriting the table.
- **A manual incident stores the fixed reason `manual`**, `http_status` NULL and `failed_checks` 0. The constraints
  stay as they are: dropping `NOT NULL` on `reason` would need a table rebuild in SQLite, and every reader already
  treats `reason` as a string. The UI translates `manual` as "Reported by hand" like any other reason.
- **At most one open manual incident per monitor**, enforced by a partial unique index on `service_id` where
  `origin='manual' AND ended_at IS NULL`. Automatic incidents keep their current rule.
- **`incident_updates`**: `id`, `incident_id` (references `service_incidents`, `ON DELETE CASCADE`), `phase`
  (`investigating | identified | monitoring | resolved`), `message`, `is_public` (default 0), `author`, `created_at`,
  `edited_at` (NULL until edited), indexed on `(incident_id, created_at)`.
  - `message` is plain text, trimmed, 1 to **1,000 characters**, no control characters other than line breaks. It is
    never rendered as Markdown or HTML, in the app or on the public page. The limit is checked by the shared schema
    and by a `CHECK` on the column.
  - At most **100 updates per incident**, so a page or a payload stays bounded.
  - `author` uses the audit actor form: `user:<id>`, or `agent:<id>` for an approved proposal. It is shown in the app
    and in MCP, never on the public page.
  - **A person can edit or delete an update** from the web UI, so a typo or a message published by mistake can be
    fixed. An edit changes `message` and `is_public` and sets `edited_at`; it never changes `phase` or `created_at`,
    because the phase drives the lifecycle. Two updates cannot be deleted, only edited: the first update of a manual
    incident (it is the report) and the `resolved` update that closed one (deleting it would silently reopen it). Every
    edit and deletion is audited. Agents never edit or delete.
- **Code placement** ([ADR 0041](0041-data-access-and-capability-folders.md)): the store lives in `monitoring/` next to
  `incidents.ts`, its queries validate rows with Zod, routes stay in `routes/service-incidents.ts`, and the contracts
  (`IncidentUpdate`, `INCIDENT_PHASES`, the message limit) go in `packages/shared` next to `Incident`.

### 2. Lifecycle

- **Automatic incidents open and close only from checks**, as today. Updates of any phase are notes. A `resolved`
  update on an automatic incident that is still open does not close it; the incident detail then shows both the
  operator's "resolved" and the monitor's "still failing". When the monitor closes it, no update is added for it: the
  timeline shows the machine's opened and recovered events from `started_at` and `ended_at`.
- **A manual incident opens with its first update**, in one transaction with the audit entry. That update cannot be
  `resolved`. `started_at` is the time it was reported (no back-dating in this issue).
- **A manual incident closes only with a `resolved` update**, which sets `ended_at` to that update's time in the same
  transaction. Nothing else closes it: not a successful check, not maintenance.
- **Closed incidents of either origin still accept updates** (follow-up notes). They never reopen an incident: a
  problem that comes back is a new manual incident.
- **A manual and an automatic incident may be open together on the same monitor.** When a monitor with an open manual
  incident starts failing, the automatic incident opens as usual; both are visible in the service's list and they are
  linked by the monitor only, with no foreign key between them. To keep the monitor independent of operator records,
  every monitor query filters `origin='automatic'`: resuming the streak, the "table is empty" check before the history
  rebuild, and `open()`, which keeps meaning "the monitor's current outage".

### 3. Uptime and SLA

- **A manual incident is not downtime.** It is a communication record; availability stays measured. Nothing a manual
  incident does reaches `service_observation_history` or the rollups, so uptime, the SLA percentage, the bars and the
  public uptime figures are unchanged by construction. This matches maintenance, which changes what was measured
  (`unknown` checks) and never edits numbers after the fact.
- **Incident statistics count both origins**: incidents per week and the previous week, mean recovery time and the
  longest clean stretch in the banner include manual incidents, because a reported problem is still a problem the
  homelab had. Only the measured figures (uptime, SLA percentage, bars) stay independent of them. A manual incident
  that stays open lowers the clean stretch until it is resolved.
- **Readers are split by purpose.** Lists people read show both origins with a "Reported" badge: the service incident
  list, the incident detail, the recent-incidents widget, the public page (see 5) and MCP `list_incidents` /
  `get_incident` (with `origin`; `get_incident` also returns the updates). Monitor-derived readers stay automatic only: `open()`,
  investigation and evidence (whose source is `monitor-incident`), the MCP open-incident count and the device
  timeline. The device contract does not change in this issue; showing manual incidents in the apps is a follow-up.

### 4. Notifications

- **Opening and resolving a manual incident notify the configured channels**, as new event kinds `reported` and
  `reported-resolved`, with localized text (English and Brazilian Portuguese) that carries the service name, the phase
  and the update's message. They go through the existing queue and destination policy. There is no cooldown: these are
  deliberate actions, not flapping checks.
- The webhook JSON keeps its fields and gains the two `event` values plus `phase` and `message`. For these events
  `reason` is `manual` and `status`, `httpStatus` and `latencyMs` are null, because nothing was measured. The user
  guide lists them, since a consumer that switches on `event` will see new values. ntfy, Telegram and Discord get the
  localized text only.
- **Updates do not notify** in this issue, and neither do updates on automatic incidents. Manual incidents add no inbox
  entry: the person who reported it already knows, and the inbox stays a record of what the monitor confirmed.

### 5. Public page

- **Automatic incidents appear exactly as today** (name, start, end), plus their public updates.
- **A manual incident appears only if its monitor is public and it has at least one public update.** Without one it is
  an internal note. This is stricter than "its service is public" alone, because a manual incident has no measured
  fact behind it, only the operator's words.
- **Each listed incident carries `updates`**: phase, time, message and, when edited, the edit time of its public
  updates, newest first, at most 10.
  Never the author, private updates, reasons, HTTP codes or internal ids. The 15-second cache is dropped when an update
  is written.
- **ADR 0006 is amended with the implementation**: operator-written text marked public is published deliberately, like
  the page description; monitor reasons stay private.

### 6. Agents

- **Agents read updates** with `incidents:read`, private ones included: `get_incident` returns them, and both
  `get_incident` and `list_incidents` carry `origin`. MCP already marks content as untrusted; messages are operator text and are treated as data.
- **Agents may propose an update to an existing incident** with `incidents:propose`, as a new managed proposal kind
  `incident-update` that a person approves in the existing review flow. A proposed update is always private
  (`is_public` is not part of the proposal); publishing it stays a human action. Approval writes the update with
  `author` `agent:<id>` and the proposal's audit trail. A proposed `resolved` update closes a manual incident only on
  approval, like one written by a person.
- **Agents cannot open manual incidents** in this issue, and nothing an agent does is published directly.
  _Amended by [ADR 0048](0048-agent-reverts-auto-approval-and-incidents.md):_ agents may propose a manual incident
  (`incidents:report`) and a public update (`public-status:propose`); both are always reviewed by a person.

### 7. Export, backup and audit

- **Incidents and their updates are history, not configuration**: export and import do not carry them, as today. A
  database backup includes them.
- **Every write is audited**: `incident-report` (open a manual incident), `incident-update` (add an update),
  `incident-update-edit` and `incident-update-delete`, with `serviceId:incidentId:phase` as the detail and never the
  message. Approved agent proposals are audited through the proposal flow.
- Writes go only through authenticated web routes; imports and the agent API (other than the reviewed proposal above)
  never write incidents or updates.

## Alternatives

- **A separate `manual_incidents` table.** Keeps the monitor's table pure, but every list (service detail, widget, MCP,
  public page) would merge two sources, and updates would need two parents. The `origin` column with filtered monitor
  queries gives the same isolation with one parent.
- **Nullable `reason` for manual incidents.** More honest, but needs a SQLite table rebuild on every installation and
  a null check in every reader, for no user-visible gain.
- **Let a `resolved` update close an automatic incident.** Would let a person or an agent hide a failure the monitor
  still sees, and the next failing check would open a new incident anyway.
- **One incident per monitor (merge a manual incident into the automatic one).** Loses the operator's timeline when the
  automatic incident closes, and couples the monitor to operator records.
- **Manual incidents count as downtime.** Would change uptime and SLA from something measured to something declared,
  and break the rule that maintenance and history follow.
- **Notify every update.** Useful for teams; noisy for a homelab and needs per-channel choice. Left for later.
- **Show any manual incident of a public service**, even without public text. Rejected above; easy to relax later.
- **Agents propose public updates**, with `public-status:propose`. Possible later; private-only keeps publication a
  human decision, consistent with ADR 0006.
- **Agents propose manual incidents.** Would let an agent's report reach notification channels after one approval;
  left for a later decision.
- **Append-only updates** (only `is_public` changeable). A public history that cannot be rewritten is more
  trustworthy, but typos stay forever; rejected in review in favour of audited edits that show their edit time.
- **Banner statistics from automatic incidents only.** Keeps them purely measured, but hides reported problems from
  the weekly count; rejected in review.

## Consequences

- One migration: a column with a default, a partial unique index and a new table; existing incidents become
  `automatic` and uptime, banner numbers, exports, the device contract and the public payload stay the same for them.
  Migration tests check that.
- Every existing query on `service_incidents` must state which origins it reads. The list above is the inventory; a
  test on the monitor checks that a manual incident is never resumed or closed by checks.
- The public payload grows by at most 10 short messages per listed incident (20 incidents).
- Two notification events and their text in both languages; webhook consumers may see new `event` values.
- New UI: a timeline in the incident detail, a form to add an update, a "Report incident" action on cards and probes,
  phase badges; keyboard, narrow screens, light and dark themes.

## Implementation notes

- Probes have no detail page, so **Manage → Probes** gets an **Incidents** dialog per probe that lists, reports and
  opens the timeline of their incidents.
- `get_incident` returns the updates with the author's kind only (`user` or `agent`), never a person's name.
- An approved agent note is written inside the review's transaction (a savepoint), audited with the person who
  approved it, and a `resolved` note that closes a reported incident notifies like a person's.

## Validation

Migration upgrade tests, store and route tests, the agent proposal flow over MCP, notification text, public payload
privacy and the frontend timeline and public view are covered by automated tests. Real delivery to notification
channels and a browser review of the new screens are not part of the automated checks.
