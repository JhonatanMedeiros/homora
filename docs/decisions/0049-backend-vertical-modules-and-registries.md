# ADR 0049: Backend vertical modules and core registries

**Status:** Accepted; amended by [ADR 0061](0061-module-subfolders.md) for internal subfolders.

## Context

Backend capabilities lived in `apps/backend/src/<capability>/`, while their HTTP handlers sat in a
flat `routes/` folder. `proposals/`, `mcp/`, `transfer/` and `rest/` imported internals from almost
every capability, so a feature that reached the web, MCP, proposals and configuration transfer
edited every central hub. `app.ts` and `runtime.ts` held business glue and mutable references
(`late.*`, `deletedConnection.current`) to work around initialization order.

## Decision

- **`core/`** holds what is not a business capability: the HTTP factory and contract registrar,
  the access guard, the domain event bus, the proposal engine, the MCP and transfer registries,
  audit, vault, configuration and logging.
- **`modules/<domain>/`** holds one capability each: `auth`, `services`, `monitoring`,
  `notifications`, `pages`, `integrations`, `discovery`, `agents`, `appearance`, `devices`,
  `weather`, `onboarding` and `releases`. A module owns its persistence, routes
  (`<domain>.routes.ts`), proposal handlers, MCP tools and transfer sections, and exports them
  through its `index.ts`. oxlint enforces that entry point for every module.
- **Modules contribute to registries instead of being imported by hubs.** The proposal engine owns
  storage, stale checks, batches and audit; each module registers the proposal kinds it applies.
  MCP tools and configuration transfer sections are registered the same way.
- **Modules talk through typed, synchronous domain events** (`connection.changed`,
  `connection.deleted`, `incident.reported`, `incident.proposed`, `monitor.changed`) published on
  `core/events.ts`. Subscribers run in the publisher's call, inside its transaction when it has one,
  so ordering and atomicity stay as they were.

## Alternatives

- **Keep capability folders and a central `routes/` folder** (ADR 0041). It keeps the fan-in that
  makes every feature touch the hubs.
- **Asynchronous events or a message queue.** Homora is one process with one SQLite database;
  asynchronous delivery would lose transactional ordering without a benefit.

## Consequences

`app.ts` composes modules instead of wiring routes one by one. A new capability adds a folder under
`modules/` and registers itself; the hubs do not change. Wire contracts, MCP tool names and scopes,
proposal kinds and transfer formats are unchanged.
