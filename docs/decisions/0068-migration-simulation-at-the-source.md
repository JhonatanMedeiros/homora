# ADR 0068: Simulating a migration at the source (F02)

**Status:** Implemented, with the owner's decision. December 2026 audit, F02.

## Context

The import preview takes a received file and reuses a shared plan (`modules/services/transfer/planner.ts`, #593). The
source cannot see what a destination would do.

## Proposal

Run the same planner against a destination snapshot and report, per portable item, one of: _preserved_, _deliberately
omitted_, _awaiting a choice_, with count differences, collisions, destination pages, unlinked items and request size.
The simulation never writes to the destination.

## Decision

The owner chose **an empty destination or an uploaded destination export**: Homora builds its own export in memory and
plans it, with the import's planner, against nothing or against the uploaded file. It never connects to another
instance (a live destination would be a new trust boundary). No command-line variant was added.

Delivered as `POST /api/config/migration/simulate` (session access, transfer body limit) and a card on the backup
settings page. The result lists, per portable item, preserved / deliberately omitted / waiting for a choice (private
addresses needing consent, pages with no room), count differences, collisions, destination pages, widgets that name a
connection (to link again), the fixed list of what a portable file never carries, and the request size; when the file
would be refused, nothing is planned.

## Data model / security

No migration. Pure planning; no writes; the destination export is untrusted data. Tests: H06 to H12 are not defined anywhere in the repository, so the battery was written from the audit's wording
(`migration-simulation.test.ts`, `services/migration-simulation.test.ts`); it should be compared with the original list.
