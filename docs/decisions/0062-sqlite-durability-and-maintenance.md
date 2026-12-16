# ADR 0062: SQLite durability and maintenance

**Status:** Accepted.

## Context

Homora keeps everything in one SQLite database, opened through the synchronous `node:sqlite`
driver: while a statement runs, the process answers nothing else. The database used WAL with the
default `synchronous = FULL`, which syncs the disk on every commit. Nothing refreshed the statistics
the query planner uses, and retention deleted all expired monitoring history and hourly rollups in
one statement.

Measured on an SSD with the history table and its indexes (1 million rows, 5,000 services):

- A small commit took 2.0 ms with `FULL` and 0.1 ms with `NORMAL`.
- Deleting the history that expires after a day offline (35,000 rows) took 0.35–0.7 s in one
  statement; after about two weeks offline (500,000 rows), 3.7–4.6 s. The hourly rollup accumulates
  one row per service and hour, so its backlog after a long stop is larger still.
- A batch of 1,000 rows took about 23 ms of CPU; a first `PRAGMA optimize` took about 230 ms, and
  later runs with nothing to do, under 1 ms.

## Decision

- Every connection sets `synchronous = NORMAL` with WAL. A power cut or operating system crash can
  lose the last commits before a checkpoint; it does not corrupt the database, and a crash of the
  Homora process alone loses nothing. For a homepage and monitor this is the better trade: a
  check result or a setting saved seconds before a power cut is not worth twenty times the cost
  of every write, nor the extra wear on SD cards.
- Every connection sets `journal_size_limit` to 64 MB, so the WAL file shrinks after a burst.
- The database runs `PRAGMA optimize = 0x10002` when it opens and `PRAGMA optimize` every hour in
  the server, as SQLite recommends for long-lived connections.
- Retention during monitoring deletes at most 1,000 expired rows of history and of rollups per
  publish, and continues on the following publishes until nothing expired is left, then returns to
  once an hour. Queries already ignore rows past retention.

## Not done

- Reclaiming free pages (`auto_vacuum`) applies only to new databases or after a full `VACUUM`,
  which rewrites the whole file and needs as much free space. It stays a manual operation.

## Consequences

Writes stop blocking requests for milliseconds, and an instance that comes back after days offline
catches up on retention without long stalls. The durability change is documented for users in the
backup guide; anyone who prefers `FULL` would need it as an option, which does not exist yet.
