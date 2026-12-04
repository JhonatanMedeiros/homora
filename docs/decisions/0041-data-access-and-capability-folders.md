# ADR 0041: SQL in capability modules, and capability folders

**Status:** Superseded by [ADR 0050](0050-drizzle-query-layer.md) for the query layer and by
[ADR 0049](0049-backend-vertical-modules-and-registries.md) for capability folders.

## Context

`@homora/db` defines the schema with Drizzle and versions it with migrations, while most backend queries are SQL
prepared on the `node:sqlite` handle. Their row types are often asserted with `as`, which
[the standards](../standards.md#contracts-and-validation) rule out at boundaries, and some routes held queries and
business rules. Separately, the backend root and the frontend shared folders had collected modules that belong to one
capability, and shared frontend code imported feature internals.

## Decision

- **SQL stays the query language.** Drizzle owns table definitions and migrations; code that already queries through it
  may keep doing so. Rewriting working queries into a query builder carries regression risk without a user-visible gain.
- **Queries live in capability modules, not in routes.** A route parses, authorizes and translates results.
- **New or moved queries validate their rows** with a Zod schema next to the query. Existing `as` assertions are
  replaced when the code that holds them is changed.
- **Backend folders are capabilities.** `auth/`, `appearance/`, `network/`, `pages/`, `services/` and
  `widget-monitoring/` join the existing ones. Production code outside them imports from their `index.ts`; tests may
  import a source file to mock or spy on it.
- **Frontend dependencies point one way:** pages compose features, features use shared code. `components/`, `hooks/` and
  `lib/` never import a feature or a page. Both rules are enforced by oxlint.

## Alternatives

- **Move every query to Drizzle.** Consistent types, but a large rewrite of queries with SQL-specific behaviour, in an
  application whose users upgrade their only copy of the data.
- **A repository layer for every table.** Adds indirection without a second consumer.

## Consequences

Row types remain only as strong as their validation, so older queries are still unchecked. The capability entry points
add one file to update when a capability exports something new. A script test records the remaining
`as {` and `as SomeType[]` casts on `node:sqlite` `.get()` and `.all()` results and fails when one is
added (`scripts/ci/sql-cast-ratchet.mjs`).

Probes and the public status page live in `monitoring/` and are exported through its `index.ts`. The
inbox lives in `notifications/`. HTTP body schemas sit beside the capability that owns the contract
(`services/`, `auth/`, `agents/`, `integrations/`, `monitoring/`); `routes/params.ts` parses an id.
`input-schemas.ts` is gone. `audit`, `vault`, `api-error`, `logger`, `config`, `security-headers`,
`server`, `mcp-server` and `shutdown` stay at the backend root, as do the development fixtures
`dev-scenario.ts` and `dev-seed.ts`.
