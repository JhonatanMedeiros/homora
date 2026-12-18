# ADR 0063: Following recovery after maintenance (F05)

**Status:** Implemented (December 2026 audit, F05).

## Context

`maintenanceSummary` (`modules/monitoring/maintenance/maintenance-summary.ts`) answers one question for the window's own
monitor: is there a fresh observation taken after the window ended? It keeps no baseline, looks only at the latest
observation, and says nothing about services that depend on the monitor. The dependency graph
(`service_dependencies`, `potentialDependents` in `@homora/shared`) is recorded by hand and is incomplete by design.

## What the person sees

In the window's summary (maintenance panel), a **Follow dependent services** list, opt-in, below the existing summary.
Each row shows a service name, its **baseline** (the last status from before the window began), its **first valid
reading after the window** (status and time), and one of: _recovered_, _still failing_, _no reading yet_, _waiting for
the next check (due by HH:MM)_. The list is labeled **hypothesis from recorded links**: it is not proof of impact or
cause. Reloading the screen shows the same rows, because the server derives them from history.

## Contract

A new `GET /api/services/:id/maintenance/:windowId/followed` (session) leaves the summary route unchanged. It returns
`{ hypothesis: true, evaluatedAt, truncated, items }`, at most 50 items of `{ id, name, depth, baseline, first, state,
dueBy }` with `state` one of `waiting`, `recovered`, `failing`, `no-reading`. The set followed is the dependents found
by `potentialDependents` from the recorded links; there is no per-request narrowing.

## Data model

No migration. Baseline is the last non-`unknown` row of `service_observation_history` before `startsAt`; the first valid
reading is the first row with `observed_at >= endsAt` whose status is not `unknown` and whose reason is not
`maintenance`, `unchecked` or `destination-blocked`. Rows older than the window never count. A reading that exists but
is older than two check intervals before `now` still counts as a first reading (it is history), but _recovered_ needs
it to be after `endsAt`. If history was pruned (30-day retention) the baseline is `null` and says so.

## Security and failures

Read-only; session access like the existing route. No private parameters are returned (names and statuses only). A
dependent with a blocked destination or no target is `no reading yet`. Window not found or older than 30 days: 404 as
today. A service without dependents shows an empty, explained list. Works with no Proxmox, integration or agent.

## Tests

Server: an old reading never confirms recovery; baseline before window; first valid after; `unknown`/maintenance rows
skipped; pending until due; truncation; unrelated window id. Client: both languages, reload shows same rows, 360 px,
keyboard, light/dark (homora-ui-check).
