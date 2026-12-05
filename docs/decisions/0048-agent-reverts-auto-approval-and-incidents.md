# ADR 0048: Agent reverts, auto-approval and reported incidents

**Status:** Accepted (issue #468)

## Context

Agents reach the same features as the web UI through reviewed proposals
([ADR 0002](0002-governed-agent-proposals.md), [ADR 0014](0014-mcp-agent-proposal-boundaries.md)). Three gaps remain:

- An approved change cannot be taken back except by hand, and an agent cannot help with that.
- Every proposal waits for a person, including routine ones (renaming a group, acknowledging an incident the person
  already knows about). ADR 0002 excluded automatic approval because it needs its own authorization model.
- Agents may add private notes to incidents, but cannot report one or propose publishing a note
  ([ADR 0044](0044-incident-updates-and-manual-incidents.md), section 6).

## Decision

### 1. Reverts

- `propose_revert` takes the id of an **approved** proposal and creates an ordinary proposal with the inverse change,
  reviewed like any other. It needs the scope the original kind needs. The inverse is computed on the server from the
  proposal's recorded change and its `before` view; the agent never supplies it.
- A revert is offered only when the inverse is exact and the current state still equals what the approval wrote. If
  someone changed it since, the answer is `revert-superseded` and nothing is proposed. Kinds without an exact inverse
  (deletions, connections, credentials, agents, incidents, widget configuration, maintenance) answer
  `revert-unsupported`.
- The revert proposal's diff records `revertOf` (the original proposal id) so the review shows what it undoes.

Revertible changes: page and group renames, group column count, card reorder within a group, tag sets, pin and
unpin, an acknowledgement that replaced none, public visibility, alert thresholds, dependency link and unlink, Summary
arrangement, link type rename and recolor, and new-service defaults. Creating a page or group is not revertible: its
inverse is a deletion.

### 2. Auto-approval

- **Off by default.** Only a signed-in person turns it on, per agent and per category, in **Manage → Agents**. Each
  change of the policy is audited (`agent-auto-approval-update`). Revoking or rotating an agent's token keeps its policy;
  deleting the identity removes it.
- **Categories**: `organization` (page and group renames, card order, tags, favorites), `acknowledgement`, and `layout`
  (Summary arrangement and group columns). Public visibility, alert thresholds and dependencies are revertible but
  belong to no category, so they are always reviewed.
- **Only revertible changes qualify**: a proposal is auto-approved only if its change is in an enabled category _and_
  has an exact inverse (section 1). This rules out every deletion, every connection or credential change, agents,
  publication, incidents, widget configuration (it can change what Homora fetches) and maintenance by construction. A tag set qualifies only if it removes no tag. A batch qualifies only if every item does.
- **Rate limit**: at most 20 auto-approvals per agent per rolling hour. Past it, proposals wait for review as usual.
- **Same path as a person**: the server approves through the existing review transaction (stale checks, expiry,
  audit), with reviewer `policy:<agent id>`. The agent cannot approve: the decision happens in the server after the
  proposal is stored, and only for the policy a person set.
- **Visible and undoable**: every auto-approval adds an inbox entry naming the agent and the change, with **Undo**. Undo
  applies the revert from section 1 immediately, as the signed-in person, audited as `review-revert`. If the state was
  changed since, Undo reports it and does nothing.
- Storage: a new table `agent_auto_approvals(agent_id, category, enabled_by, created_at)`; existing installations get
  an empty table, so nothing changes until a person opts in.

### 3. Reported incidents and publication by agents

- New managed kind `incident-report`: an agent proposes opening a manual incident on a monitor with its first update.
  Approval calls the same store as the web route and notifies the channels (`reported`), as a person's report does.
  It needs the new scope `incidents:report`.
- `incident-report` and `incident-update` accept `isPublic`. `true` needs the new scope `public-status:propose`. The
  review marks such a proposal **Makes this public** and the approval invalidates the public page cache.
- Neither is ever auto-approved. This amends ADR 0044, section 6 ("Agents cannot open manual incidents"; "a proposed
  update is always private"): both are now possible, always behind a person's review.

## Alternatives

- **Revert by audit event id.** Audit events record an action and a short detail, not the change; the proposal holds
  the exact diff, so reverts start from it.
- **Generic undo from snapshots.** Restoring a whole configuration snapshot would also undo other people's changes.
- **Auto-approval by risk score or per tool.** Harder to explain and to audit than "these categories, only reversible,
  at most 20 an hour".
- **Agents approve their own proposals with a special scope.** A stolen token would then change everything it can
  propose; with a server policy a token gains nothing it did not have.
- **Auto-approve publication of incident notes.** Publication cannot be undone once read, so it stays reviewed.

## Consequences

- One additive migration (the policy table). Existing tokens gain no scope; existing proposals are unchanged.
- The inbox gains a kind of entry with an action, in English and Brazilian Portuguese.
- The reverse of each revertible change is code that must follow future changes to that kind; tests apply a change,
  revert it and compare the state with the start.
- ADR 0002's exclusion of automatic approval is replaced by section 2.
