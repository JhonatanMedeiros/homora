# ADR 0066: Local restore rehearsal (F01)

**Status:** Implemented as both a command and a screen (December 2026 audit, F01). The owner asked for both.

## Context

A backup (`pnpm backup`) and the restore pause (`HOMORA_ALERT_RESTORE_MODE`) exist. Nothing lets the operator check a
backup before replacing data.

## Proposal

A read-only verification of a **copy** of the backup: the file is copied to a throwaway temporary directory with
mode 0600 (never opened in place), opened without starting integrations, monitoring, workers or any transport, and
checked for: file missing or unreadable; SQLite integrity; migration state (older: upgradable, newer: refuse);
encryption key present and able to decrypt a stored credential sample (counts only, never values); session-secret and
asset/background files referenced by the database; pending deliveries and follow-ups by type with the age of the oldest
(so an old alert is distinguishable); backup creation time. The result is a list of named components, each _ok_,
_missing_, _incompatible_ or _warning_; an intentionally incomplete copy must name the missing component. The
temporary copy is deleted at the end.

## Decision

One engine (`apps/backend/src/modules/restore/`), two entrances. The command `pnpm restore:rehearse <backup>` (and
`scripts/restore-rehearsal.mjs` in the image) reads the backend build and works with Homora stopped. The Settings card
runs the same engine through `GET /api/restore/rehearsal/backups` and `POST /api/restore/rehearsal`. To keep the screen
from becoming a way to open arbitrary files or to upload a database full of credentials, it **never takes a path or an
upload**: it lists `*.sqlite`, `*.sqlite3` and `*.db` files in the live database's own folder (other than the database)
and opens only a name from that list. Both are session-only and read-only. The screen runs one rehearsal at a time (409 `rehearsal-busy` otherwise); `PRAGMA
integrity_check` runs in a worker thread, so a large copy does not stop the server from answering. The engine copies the file to a private
temporary folder, reads the key without ever creating one, and returns closed codes and counts instead of messages, so no
value from the data reaches the output. Reads use Drizzle (ADR 0050); a table an older backup lacks is reported as skipped.
`@homora/db` gains `inspectMigrationHistory`, which reuses the migrator's history rules without writing.

## Data model / security

No migration, no schema change. Never prints sensitive values; no network access; reports counts only.

## Tests

Scripts tests with synthetic databases: complete copy ready; missing key; wrong key; missing file; old pending alert;
newer migration; intentionally incomplete copy names the component; nothing is written beside the source.
