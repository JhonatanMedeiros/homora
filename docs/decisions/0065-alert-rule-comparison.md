# ADR 0065: Comparing alert rules before publishing (F04)

**Status:** Implemented (December 2026 audit, F04).

## Context

`POST /api/alerts/rules/simulate` routes one hand-written event through the saved rules. The decision history
(`alert-decisions`) records what real events did. Nothing compares the saved rules with a draft.

## What the person sees

In the rule editor, **Compare with saved rules**: runs the saved rule list and the draft list over a bounded sample of
recent local events (at most 200, from the last 30 days) and reports: how many would change channel, how many would
newly be suppressed (discarded), how many would stop being suppressed, grouping differences (events that would fall in
another alert group), labeled channel names, and **"not enough history"** when the sample is under 20 events. Nothing
is saved and nothing is delivered until the person confirms the existing save.

## Contract

New `POST /api/alerts/rules/compare` (session): body is the draft rule list (same strict schema as one rule, max 50).
Response: counts, up to 20 sample rows (event type, severity, monitor name, current channels, draft channels), a
`sample` block `{ size, from, to, sufficient }`. The router (`routeAlert`) is reused unchanged and called with the
draft list in memory.

## Data model

None. No migration. Reads decision history only; the transaction is read-only; the endpoint does not enqueue or call
any transport. Silencing state is read, not changed.

## Security and failures

The body carries the whole draft list (saved rules with the edited one replaced, or the new one added with a free id), validated like a saved rule (unknown monitor, group or channel: 400). A decision that already carries a `silence_id` is counted as `silenced` and left out of the change counts; a rule cannot unsilence it. Channel credentials never appear:
only id and label. If history is empty the answer says so rather than reporting zero changes as safe.

## Tests

Server: unchanged draft yields zero changes; moved channel counted; discard added/removed; silenced alerts; insufficient
sample; a fake transport asserts zero sends; no row in `alert_*` tables changes. Client in both languages.
