# ADR 0064: Explaining a service's state on its card (F03)

**Status:** Implemented (December 2026 audit, F03).

## Context

`monitoringCoverage` (`modules/monitoring/coverage/coverage.ts`) already derives, per target, one reason
(`missing-target`, `stale`, `unknown`, `blocked`, `maintenance`) from the saved observation, check interval and
freshness. It is shown only in Activity. A card showing "no measurement" cannot tell why.

## What the person sees

On the service's page (the screen the card's details button opens), a **Why this state?** panel shows: the **opening address**
(the card URL) and the **monitored target** shown separately (they can differ: `checkUrl`, agent, probe); the
**measurement source** (Homora's own check, remote agent _name_, or none); the **age** of the last reading; the
**reason** in plain words (no target; destination blocked by policy; reading too old; remote agent late; in
maintenance; not yet checked); and which reading produced the Summary state. Query strings, fragments and credentials
in URLs are never shown; the panel shows scheme, host and path only.

## Contract

New `GET /api/services/:id/state-explanation` (session), reusing the coverage computation (extracted per-target
function) and returning `{ reason, source: {kind: 'homora'|'agent'|'none', name?}, openAddress, target, observedAt,
ageSeconds, intervalSeconds, evaluatedAt }`. The server computes everything; the client only formats. `agent late` is
`reason: 'stale'` with `source.kind = 'agent'`; permission/blocked is `blocked`.

## Data model

None. No migration.

## Security and failures

Addresses are reduced to origin and path on the server; credentials, query and fragment are removed before leaving it.
Agent names are shown, tokens never. 404 for unknown id. Local service without integration: source `homora`.

## Tests

Server cases for each reason, agent late versus agent missing, address redaction with inert markers, probe versus
card. Client in both languages, keyboard, 360 px, dark.
