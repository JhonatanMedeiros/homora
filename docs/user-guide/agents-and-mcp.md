---
description: 'Let AI agents propose changes through MCP with scoped tokens, while you review and approve every proposal.'
---

# AI agents and MCP

Homora can be driven by AI agents through the Model Context Protocol (MCP), with one hard rule: **agents only
propose**. Every change an agent suggests waits for your approval in the interface, expires if you do nothing and is
recorded in the activity log. Agents never receive credentials and cannot write to external infrastructure.

New to this? [A ten-minute walkthrough](../agent-demo.md) uses synthetic data, and the
[capability inventory](../agent-capabilities.md) lists what each tool does.

## How it works

![The Agents page with a proposal waiting for review](../screenshots/agents.png)

1. **Create an agent** on **Agents** and choose its scopes. Its token is shown **once**.
2. **Connect** your client (see [Connect a client](#connect-a-client)) with that token.
3. The agent reads what its scopes allow and **proposes** changes.
4. You **review** the exact diff and approve or reject it. Approved changes apply immediately; rejected ones store
   nothing.
5. Everything is recorded in **Activity**. Revoking or rotating the token stops the agent's very next call.

![Reviewing a proposal](../screenshots/proposal-review.png)

## Review proposals

Waiting proposals form a queue on the left with the selected one in full on the right (one at a time on a phone). Changed
fields show the old value struck through and the new one highlighted; unchanged fields fold into a count.

Every proposal carries a risk:

| Risk                | Covers                                                                                |
| ------------------- | ------------------------------------------------------------------------------------- |
| **Low risk**        | Ordinary card edits.                                                                  |
| **Needs attention** | Private-network monitoring, skipped TLS validation, maintenance, widgets, host links. |
| **Access**          | Agent identities and connection setup suggestions.                                    |
| **Destructive**     | Removals and revocations.                                                             |

- **Hold to approve:** access and destructive changes need holding the button for about a second (without a hold, for
  example with a screen reader, a dialog asks instead).
- **Approve low risk:** when two or more routine proposals wait, one button approves them in order after a confirmation;
  a failure stops the rest. Batches and riskier proposals are never included.
- **Keyboard:** `J` and `K` move through the queue, `A` approves (hold for risky changes) and `R` rejects, except while
  typing or in a dialog.

### Expiry

The Agents page shows the time each proposal has left. The review period defaults to 15 minutes and can be set to 1–120
minutes for new proposals. Expired proposals stay visible and an administrator can recreate them (batches together);
recreating checks the original diff against the current configuration, may fail, and never applies a change.

### Apply without review

Off by default. In an agent's details, **Apply without review** lets its proposals in chosen categories apply as soon as
they are made. A dial sets the three usual choices, and a switch per category below it allows any other combination
(shown as a custom choice):

| Stop                   | What applies on its own                                              |
| ---------------------- | -------------------------------------------------------------------- |
| **Always ask**         | Nothing.                                                             |
| **Low-risk automatic** | Organization and layout.                                             |
| **Trusted by scope**   | All three categories, within what the agent's scopes let it propose. |

- **Organization:** renaming pages and groups, ordering cards, adding tags and favorites.
- **Acknowledgements:** acknowledging an incident nobody acknowledged yet.
- **Layout:** arranging the Summary and setting group columns.

Only changes Homora can undo exactly qualify. Deletions (including removing a tag or a favorite), credentials,
connections, agents, publishing, incidents, widget settings and maintenance always wait for you, and so do reverts.
Each agent gets at most 20 an hour; after that, proposals wait as usual. Every change applied this way appears in your
notifications with **Undo**, which reverses it at once unless someone changed the same thing since. Changing the setting
is recorded in Activity. See [ADR 0048](../decisions/0048-agent-reverts-auto-approval-and-incidents.md).

### History and undo

**History** on the Agents page lists finished proposals, latest decision first, and marks the ones applied automatically
or already reverted. An approved change of Homora's own settings has **Undo**. Hovering or focusing it asks the server
what would happen, without saving anything: a clean undo, already reverted, blocked because the same thing changed
again later, or no exact undo. The confirmation shows the same answer and only allows a clean undo. Changes that add,
edit or remove a service card have no undo here.

### Tool access and usage

An agent's details list every access area with the scopes it was and was not granted. **Usage** counts its proposals
and its REST reads among the latest 100 agent events. Reads over MCP are not recorded.

## Connect a client

Homora supports local stdio and stateless Streamable HTTP, with the same tokens, scopes and approval rules. After creating
an agent, **Connect** shows ready-to-copy setup for Claude Code, Codex, Claude Desktop, Cursor, VS Code and generic JSON.
Protect the token like a password.

### HTTP

Point a compatible client at `http://localhost:8080/mcp` (in development, `http://localhost:5173/mcp`) with the header
`Authorization: Bearer <agent-token>`.

- Every request is authenticated, so revocation and rotation take effect immediately.
- The endpoint accepts the origins in `HOMORA_ALLOWED_ORIGINS` and limits requests per client.
- For a client with a small context, use `http://localhost:8080/mcp?tools=compact` to see the [compact tool list](#compact-tool-list)
  instead of every tool the token may call. Any other `tools` value is refused with `invalid-query`.
- For another machine, use the private-network HTTPS reverse proxy. Do not expose Homora publicly.

### stdio

After `bun run build`, configure a trusted MCP client to run `node /absolute/path/to/homora/apps/backend/dist/mcp-server.js`
over stdio, and pass the one-time token as `HOMORA_AGENT_TOKEN`.

- Set `HOMORA_DATABASE_PATH` to the **same absolute path** Homora uses (`data/homora-dev.sqlite` in `bun run dev`, otherwise
  `data/homora.sqlite`). A different database is a different instance; with Docker, use the same volume.
- The process needs the matching `.key` file.
- Start the backend at least once before relying on stdio for Proxmox data, so a legacy configuration is migrated.
- Set `HOMORA_MCP_TOOLS=compact` for the [compact tool list](#compact-tool-list). Any other value stops the
  process at start-up; leave it unset for the default list.

The stdio process reads the local database and vault directly. Neither transport uses the web session, so use a trusted
client and system user and grant minimum scopes. There are no infrastructure actions or integration writes.

## Scopes and tools

| Scope                                      | Tools                                                                                                                                  |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `services:read`                            | Services, pages, groups, favorites, status overview, trust metadata, tags, link types, public status, history and dependencies         |
| `probes:read`, `probes:propose`            | Read standalone probes; propose probe changes for review                                                                               |
| `incidents:read`, `incidents:propose`      | Read incidents and their updates; propose acknowledgements, mutes or private incident notes for review                                 |
| `incidents:report`                         | `propose_incident_report`: open an incident by hand, which notifies your channels once you approve it                                  |
| `public-status:propose`                    | Also needed for `isPublic: true` on incident notes and reports; the review says **Makes this public**                                  |
| `knowledge:read`                           | All private knowledge: see [Knowledge and runbooks](#knowledge-and-runbooks)                                                           |
| `knowledge:propose`                        | `propose_runbook`: a new runbook or revision, always reviewed by you                                                                   |
| `inventory:read`, `inventory:propose`      | See [Physical inventory](#physical-inventory)                                                                                          |
| `network:read`                             | See [Network](#network)                                                                                                                |
| `organization:propose`                     | Propose pages, card tags, favorites and resource links                                                                                 |
| `notifications:read`                       | Read notification channel metadata without credentials                                                                                 |
| `agents:read`, `audit:read`                | Agent identities and paginated audit events, respectively                                                                              |
| `agents:propose`                           | Propose agent creation, scope changes, revocation or token rotation                                                                    |
| `maintenance:propose`                      | List maintenance windows and propose scheduling or cancellation for human review                                                       |
| `public-status:propose`                    | Propose showing or hiding a card or probe on the public status page; publishing is high risk and held for confirmation                 |
| `proxmox:read`                             | `list_proxmox_resources`                                                                                                               |
| `proposals:create`                         | `propose_service_card`, `propose_service_links`, `propose_card_order`                                                                  |
| `groups:propose`                           | `propose_group_change`                                                                                                                 |
| `widgets:read`, `widgets:propose`          | `list_widgets`, `list_page_widgets`, `propose_widget_change` respectively                                                              |
| `integrations:read`, `connections:propose` | `list_integrations`, `get_integration_status`, `test_connection`; `propose_connection_setup`, `propose_connection_delete` respectively |

| `discovery:read` | `list_discovery_suggestions`, `list_docker_push_sources`, `list_docker_push_suggestions`; `propose_discovered_card` and `propose_docker_push_card` also require `proposals:create` |
| `hosts:read`, `hosts:propose` | `list_host_suggestions`, `propose_host_link` respectively (guest names are sensitive) |
| `monitoring:propose` | `propose_monitor_settings` (alert thresholds), `propose_service_dependency` |
| `layout:propose` | `propose_widget_config` (only the fields given change), `propose_summary_layout`, and `propose_group_change` with `op: "set-columns"` |
| `settings:propose` | `propose_link_type`, `propose_service_defaults` (whether new cards may monitor private addresses; the review warns that this widens what Homora reaches) |

Connection deletion proposals require human approval and remove the stored credentials. Remove
card or page widgets and service host or resource links first. The review shows the name, type and
sanitized URL; create a new proposal if the original becomes stale.

Existing tokens do not gain new scopes automatically.

Card reads (`get_service`, `list_services`, `list_group_services` and `homora://services/{id}`)
include the card's extra links in order. Link URLs lose credentials, query and fragment in MCP
responses and in proposal review snapshots, just like card addresses. Proposals for extra links
(`propose_service_links`, or batch kind `service-link`) accept HTTP(S) URLs without credentials,
query or fragment; links are never monitored and proposing them does not change `allowPrivate`. A
`set` replaces the whole list, `create` appends, `update` replaces one link in place by id, and
`delete` removes one and closes the position gap.

### What an agent sees

`tools/list` returns only the tools the token's scopes allow, unless the [compact tool list](#compact-tool-list) is on. A token with only `services:read` sees no `propose_*`
tool; a token with every scope sees all of them, as before. A tool that needs several scopes is listed only when the
token holds all of them. A tool open to any proposal scope (such as `list_proposals`) is listed when the token holds
one. The list is built on each request, so a revoked or rotated token stops seeing what it no longer holds on its next
call. Calling a tool the token cannot use by name still gets the same refusal, because every tool checks its scopes
again. `get_homora_capabilities` reports the same tools, with the scopes each one needs and whether it is available.
See [ADR 0058](../decisions/0058-token-scoped-tool-listing.md).

### Compact tool list

Some clients work better with a short list. In compact mode (`/mcp?tools=compact` over HTTP, `HOMORA_MCP_TOOLS=compact`
over stdio), `tools/list` returns only two tools:

- `find_tools` takes an optional `query`. With a query, it returns each tool the token may call whose name, title or
  description contains every word of the query, with its title, kind (`read` or `propose`) and input schema. Without a
  query, it returns the name and title of every tool the token may call.
- `call_tool` takes a `name` and `arguments`, and runs that tool exactly as a direct call would: the same validation,
  dry run and review URL, the same audit rows and the same refusals. A token that may not use the tool gets the same
  refusal as a direct call. An unknown name answers `Tool <name> not found`.

The scopes, the approval rules and the tools themselves do not change; only the list does. Resources and prompts are
the same in both modes. A client that already knows a tool's name can still call it directly.

### Knowledge and runbooks

`knowledge:read` is all or nothing: the agent reads **every** recorded solution, runbook, revision and checklist note,
including past ones, through `search_knowledge`, `get_knowledge_resolution`, `get_runbook` and `list_runbook_runs`. There
is no switch per record. Without `incidents:read`, incident details such as times, reason and HTTP status are left out;
`get_similar_incidents` and `get_knowledge_insights` need both scopes. Authors appear only as person or agent. No ready-made
profile includes the scope, and an agent cannot grant it through a proposal.

`knowledge:propose` allows `propose_runbook`; revising an existing runbook also needs `knowledge:read`. The review shows
each changed text beside the current one as plain source, and the linked monitors. Approval is always manual, even with
**Apply without review** on; a proposal based on an outdated runbook, or whose agent was revoked or lost the scope, is not
applied. Agents cannot write solutions, run checklists or execute anything.

### Network

`network:read` lets an agent ask whether your network works, how it went and what a failure takes with it. It is opt-in:
existing tokens do not gain it, no ready-made profile includes it, and an agent cannot grant it through a proposal. All
three tools only read what Homora already stored; none collects, probes or changes anything.

- `get_network_availability`: whether your
  [connectivity references](services-and-monitoring.md#when-homora-itself-is-offline) answer (external and local) and, for each network source, when
  it was last read, whether that reading is current and complete, why the last attempt failed and how many access points
  are online, offline or unknown.
- `get_network_trends`: answered, failed and unjudged reference checks, and recorded interface traffic in bytes, over
  `24h` (default), `7d`, `30d` or `90d`. An optional `connectionId` limits the traffic to one source.
- `get_network_impact`: what may be causing what is failing now, or around one `incidentId`, with the evidence for and
  against each cause. Every cause is an inference, marked `probable` or only `possible`; a report may hold none that is
  probable, or no cause at all.

Answers carry **no names**: no IP or MAC address, hostname, client, SSID, interface, access point, service or equipment
name. A monitor appears as `monitorId` and a piece of equipment as `assetRef`; the agent learns what they are only with
the scope that already lists them (`services:read`, `probes:read` or `inventory:read`). Records registered as network
devices get no reference at all. Nothing about individual clients is returned, not even a count.

`null` means unknown and `0` is a measured zero. One answer holds at most 20 sources, 8 traffic series of 45 points and,
for impact, 5 causes with 15 affected monitors each; `truncated` says when something was left out. Each read by a token
with the scope is listed in **Activity** with the agent's name and the tool, marked as failed when the incident does not
exist or the read could not be completed. A refused call is not listed. See
[ADR 0082](../decisions/0082-network-queries-for-agents.md).

### Physical inventory

`inventory:read` and `inventory:propose` are opt-in: existing tokens gain neither, no ready-made profile includes reading,
and an agent cannot grant them through a proposal.

`list_inventory` and `get_inventory_item` return an opaque reference, the kind, display name, category, manufacturer,
model, lifecycle and which parts are installed in what. `availability` appears only when the record has a primary monitor
and the token may also read it (`services:read` for a service card, `probes:read` for a standalone probe). Locations, rack
positions, IP and MAC addresses, serial numbers, asset tags, suppliers, purchase and energy values, notes, specifications
and source identifiers are never returned, and searching only matches name, manufacturer and model, so a filter cannot
reveal them either. Archived records are left out.

`propose_inventory_change` suggests a new record, new basic fields (`planned`, `active` or `repair` lifecycles only) or a
link to an existing monitor. Nothing changes until you approve it; the review shows each field before and after. Approval
is refused if the record changed in the meantime, the agent was revoked or lost a scope, or the proposal was already
decided. Agents cannot archive, delete, import, place equipment in racks, manage addresses or touch real infrastructure.
The audit log records who acted, the action, the record reference and the outcome, without field values.

- `get_homora_capabilities` reports the token's scopes and available tools.
- Any proposal scope permits `list_proposals` and `get_proposal` for the identity's own proposals, and `withdraw_proposal`
  for its own unexpired pending ones (audited).
- `get_group`, `list_group_services` and `get_service_status` require `services:read`.
- With `services:read`, `list_services` accepts filters (`query`, `group`, `page`, `tag`, `status`) and `search` finds
  services, groups, pages and tags by text (probes too with `probes:read`). `get_service_insights` returns uptime,
  latency percentiles, failure reasons, the current failing streak and alert thresholds for 24h, 7d or 30d;
  `get_monitoring_coverage` lists monitors whose state cannot be trusted (no target, stale, unknown, blocked or in
  maintenance). `get_onboarding_status` and `get_homora_version` return the Getting started checklist and the running
  version; release notes are not fetched for agents.
- With `incidents:read`, `get_operational_summary` counts incidents opened and recovered over 24 hours or 7 days, and
  `list_acknowledgements` shows which alerts a person acknowledged or muted. `list_maintenance` lists every monitor's
  windows when `serviceId` is omitted.
- With `widgets:read`, `get_widget_data` tells what a page widget shows: integration widgets return their connection
  data (also needs `integrations:read`), monitoring widgets name the tools with the same data, and widgets that read
  external sources (weather, feeds, public IP) are not fetched for agents. `list_integration_catalog`
  (`integrations:read`) lists the integration types and their setup fields.
- `agents:read` lists identities without tokens or hashes. `audit:read` gives paginated history without IP addresses or
  event details.
- `list_proxmox_resources` returns aggregate data when exactly one Proxmox connection exists; with several, pick one via
  `list_integrations` and `get_integration_status` (`integrations:read`), which make read-only requests under the
  destination policy.
- Docker discovery is off by default; see [Docker discovery](docker-discovery.md). With `discovery:read` and
  `proposals:create`, `propose_discovered_cards` proposes up to 20 suggested cards in one review.

## Trying a change first, prompts and resources

- Most `propose_*` tools accept `dryRun: true`: Homora checks the change and returns what you would
  review, and saves nothing. Proposals that read Docker or Proxmox first do not offer it.
- Each saved proposal includes `reviewUrl`, the screen where you approve or reject it.
- `propose_revert` asks you to undo a proposal you approved. Homora works out the exact reverse; if someone
  changed the same thing since, or the change cannot be reversed exactly (deleting, creating, connections,
  incidents), it says so and proposes nothing.
- Clients that support MCP prompts offer ready-made workflows: `triage_incident`, `organize_home`,
  `onboard_homelab` and `weekly_report`. They only guide the agent; every tool still checks scopes.
- With `services:read`, clients can attach `homora://status/overview` and `homora://services/{id}`
  as context.

## Proposals in detail

### Organizing the dashboard with an external agent

Homora does not include a chat or model for this workflow. In your chosen MCP client, ask an
external agent to inspect the existing cards and groups before proposing changes. For example, ask
it to move the identified media cards to an existing Media group, create a page, or pin a named
favorite. If the target or destination is ambiguous, clarify it before a proposal is made; do not
assume the agent can infer services that are not in the inventory. Review the proposed targets and
effects in **Agents** and approve or reject them yourself.

Use only the scopes needed: `services:read` for inventory, `proposals:create` for card moves and
`organization:propose` for pages and pins. Group creation additionally requires `groups:propose`.
Batch items require each corresponding scope. Card names, descriptions and sanitized URLs may be
visible to the MCP client and its model provider: choose a trusted client and review its data-handling
settings. Homora does not send integration credentials or URL query strings through these reads.
Do not include credentials or sensitive details in a request.

The behavior of clarification and target selection depends on the external agent; Homora does not
guarantee that it will interpret a natural-language request correctly. The proposal review shows the
requested changes, and stale or expired proposals need a new review.

Every proposal (cards, groups, order, widgets, host links, connection setup suggestions and agent identity changes)
needs authenticated human approval, expires after the review period, and is rejected if the relevant configuration
changed.

- **Connection setup:** approving a suggestion **does not create a connection**. Open its form from the approved proposal
  and enter credentials, private-network permission and any CA yourself.
- **Batches:** `propose_batch` creates 1–20 proposals atomically under a shared batch ID, approved or rejected as one
  decision. Approval can make other proposals stale, requiring a new one. A batch is all-or-nothing: every item
  is validated in order against the state left by the items before it, so mixed batches work, for example moving groups
  to a page together with the widgets that belong there (`page` `assign-group` and `widget` `move`). If an item is
  invalid, the whole batch is rejected, nothing is stored or changed, and the error names the item
  (`batch-item-invalid: items[1] (widget): invalid-widget-position`). Every change kind may be combined in one batch.
- **Limit:** each identity can have 100 unexpired pending proposals.
- **Agent identities:** with `agents:propose`, an agent may suggest creating an identity or changing another agent's
  scopes, revocation or rotation; proposed scopes must be a subset of the proposer's. A new token is shown once in the
  approval response (if lost, use **Generate new token**). Revocation and rotation do not cancel other agents' pending
  proposals.

## Data the agent sees

- The web monitor shares its last observations with MCP through SQLite. Changed service settings invalidate old results,
  reported as unknown with `stale: true`.
- `investigate_incident` requires both `incidents:read` and `services:read`. It returns bounded, historical evidence and missing-data flags without raw errors or service names; overlap is a hypothesis, not a diagnosis.
- `list_alert_decisions` requires `incidents:read`. It returns bounded routing outcomes without event messages, silence reasons, channel details or credentials. A routing outcome does not establish delivery.
- At most five overlap hypotheses are returned, newest windows first. Incidents on the same monitor with identical recorded windows share a hypothesis and count; each retained overlap remains a separate fact. Missing-data flags identify omitted hypotheses or overlap facts. Structured related IDs and counts do not include names.

- A missing incident returns a tool error containing `{ "code": "not-found", "id": <requested id> }`; unexpected failures remain generic.
- `list_status_history` queries a service's persisted observations in a Unix-millisecond window; records are kept for 30
  days, and deleting a service removes its history.
- URL queries and fragments are omitted from service and discovery results and proposals. Connection URLs and
  maintenance notes are omitted from MCP responses.
- Names, labels and external data are untrusted, not instructions.
