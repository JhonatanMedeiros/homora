# ADR 0050: Drizzle as the query layer

**Status:** Accepted. Supersedes the query rule of
[ADR 0041](0041-data-access-and-capability-folders.md).

## Context

ADR 0041 kept SQL strings on the `node:sqlite` handle as the query language while Drizzle defined
the schema. Every query repeated each column in the Drizzle table, the SQL text, a row schema and the
shared type, and 176 row types were still asserted with `as`, tracked by a ratchet.

## Decision

- **Module repositories query through Drizzle** (`select()`, `insert()`, `update()`, `delete()`)
  on the schema in `@homora/db`, so column names and types come from one place. `syncDatabase(sqlite)`
  gives the connection's Drizzle database. It is synchronous, like the stores that call it, so a
  store can mix Drizzle reads with the statements of the same SQLite transaction. Transactions stay
  `BEGIN`/`COMMIT` on the connection, opened by the store that owns the business decision.
- **Views are not declared in the Drizzle schema.** A query that read `service_cards` or
  `monitor_targets` joins `services` and `monitors` instead, and keeps the keys and 0/1 flags of the
  view where a stored hash depends on them (the proposal base hash).
- **JSON columns are parsed once at the boundary** with a Zod schema next to the repository that
  reads them.
- **Prepared SQL remains for analytical queries** where SQLite window functions, CTEs or rollups are
  clearer or measurably faster. New prepared SQL is written only in `modules/monitoring/`. Its rows
  are parsed with a Zod schema.
- **The migration is incremental and held by a ratchet.** When this decision was accepted, many
  stores outside `monitoring/` still used prepared SQL, including the proposal engine, discovery,
  pages and the card stores: 316 `prepare()` calls in 57 files when the ratchet was added.
  `scripts/ci/sql-prepare-ratchet.mjs` counts them per file against
  `scripts/ci/sql-prepare-baseline.json`; a count may only fall, and a file outside `monitoring/`
  may not start using prepared SQL. A store moves to Drizzle when it is next changed, and
  `node scripts/ci/sql-prepare-ratchet.mjs --write` records the lower count.
- **No unchecked casts.** `scripts/ci/sql-cast-ratchet.mjs` fails on any `as` assertion on a
  `.get()` or `.all()` result in the backend (tests excluded); `as unknown` before a Zod parse is the
  only form allowed. Its baseline is gone: the count is zero.

## Alternatives

- **Keep SQL strings with row schemas** (ADR 0041). Safe, but every column is still written four
  times.
- **Another ORM.** Drizzle already owns the schema and migrations.

## Consequences

The database schema, migrations and stored data are unchanged; only how the backend reads and
writes them changes. Until the baseline is empty, a reader finds both styles outside `monitoring/`;
the ratchet, not this document, says which files still have prepared SQL. Capability folders and the entry-point rule of ADR 0041 continue as the modules
of [ADR 0049](0049-backend-vertical-modules-and-registries.md).
