---
description: 'Export and import configuration, and back up and restore the database and its keys.'
---

# Import, export and backup

| Tool       | What it does                                                                |
| ---------- | --------------------------------------------------------------------------- |
| **Export** | Produces a portable file of your cards and layout.                          |
| **Import** | Brings in cards from Homora, Homepage or Dashy.                             |
| **Backup** | Copies the whole database, including the account and encrypted connections. |

![Export and import settings](../screenshots/settings-backup.png)

## Export

In **Settings**, download your groups, cards and their order as YAML or JSON (`GET /api/config/export`).

- The file leaves out saved passwords, tokens, integration connection settings and internal IDs. Addresses (cards and
  extra links) are copied exactly as stored, including any query string or fragment, and the file can contain page
  widget names and connection names: review it before sharing.
- Since file version 7, each page's widgets include the Summary's own, and customized
  [Summaries](dashboard.md#customize-the-summary) are exported per page in the optional `summaryLayouts` field. A page
  that holds only untouched Summary widgets takes the file's widgets and arrangement. A page you already changed keeps
  its arrangement and does not receive a second copy of a Summary widget it has with the same name and options. Older files still import, and their new
  pages start with the default Summary. An invalid arrangement is ignored with a warning. A file may list up to 500
  widgets.
- Extra addresses (Links) are exported with their type name and color, and pinned favorites as `pinned: true`. Older
  files still import.

### Share a reviewed copy

The file above is a **private** copy: it keeps addresses exactly as stored. To hand a configuration to someone else, use
**Share a reviewed copy** in the same settings page (`GET /api/config/export?share=true`). It is a separate flow: it
shows what it will remove, you review it, and only then can you download it. Your own configuration and your private
export are never changed, and nothing leaves the machine until you download.

- **Always removed:** sign-in details (`user:password@`), query strings and fragments in card addresses, check
  addresses, extra links and icon addresses, and the connection names of widgets. Runbooks and the physical inventory
  never go in a shared copy, even if you ask for them.
- **Your choice:** hide the host and port of private and local addresses of any kind (web, database, `tcp://`,
  or a host written without a
  scheme; private ranges, Tailscale `100.64.0.0/10`, `0.0.0.0`, and names such as `.lan`, `.local`,
  `.home.arpa`, `.internal` or without a dot), replaced by `local-host.invalid`; this
  breaks the link, so it is off by default, remove card descriptions, and leave out page widgets with their Summary
  arrangements, the custom CSS, or the capacity and heartbeat entries.
- **The review** counts what was removed and lists each address that changed, with what changed, because those links
  may stop working as they did (a removed query string often carries a token or a view the link needs).
- **What it does not do:** it removes the fields it knows about. It does not detect secrets typed into names,
  descriptions, widget settings or other free text, so read the file before sharing it. The file keeps the same format
  and imports like any other.

### Runbooks

Runbooks are left out unless you turn on **Include runbooks** (`?runbooks=true`). Such a file carries the current text of
each runbook, whether it is archived, and the names and addresses of its monitors. It carries no solution, incident, run,
note, author or history. Read it before sharing: procedures often describe your network.

Importing a file with runbooks previews each one as **New**, **Already exists** or **Conflict**. Monitors are matched by
address and name, including the ones the same file adds; anything missing or ambiguous is reported and left unlinked. A
runbook whose id or title says something else here is never overwritten: it is skipped, or added as a numbered copy if
you choose **Add conflicting runbooks as copies**. Entries that are invalid or look like they contain a credential are
skipped. A file that cannot be saved completely changes nothing. Imported text is limited by the 1 MB file size.

Files with runbooks use format version 10, which older releases refuse; files without them are unchanged.

### Inventory

The [physical inventory](inventory.md) is left out unless you turn on **Include the physical inventory**. That file
holds serial numbers, prices, notes, locations and network addresses; see
[Backup and transfer](inventory.md#backup-and-transfer).

### Uploaded icons

A card with an icon from your [library](appearance.md#icon-library) is exported as `upload-sha256:` followed by the
fingerprint of the picture, never by its id. Importing links it to an icon with that very picture; without one the card
shows its initial and the preview warns. Such files use format version 12, which older releases refuse. The pictures
themselves travel only in the database backup.

## Import

Pick the format (Homora, Homepage or Dashy) and a file. Homora previews what will be added, what already exists and what
was ignored, and writes nothing until you confirm.

- A file that is not valid YAML or JSON, or not a configuration, shows an error instead of a preview.
- Import only adds: nothing is overwritten or removed. Files from earlier format versions still import.
- Imported cards cannot monitor your private network unless you tick that option for a Homora file you trust. That
  choice, like the page chosen as destination and the runbook and inventory copies, belongs to the file under review:
  removing or replacing the file, or restarting the review, clears it, and a late answer for an earlier file is
  ignored.
- The file may hold up to 1 MB of text, and less when it has many quotes or line breaks, because the import request
  wraps it in JSON. Homora refuses a file that cannot be sent, and the export card warns before you download a file
  that could not be imported again. Pages beyond the limit of 12 are listed in the preview as not created, with their
  groups and widgets, before anything is written.
- Page names and link type names are the same ignoring case and accent composition ("Área" and "área"). Pages stored
  earlier with such twin names stay as they are; an import that names one reports the collision and merges nothing.
- A card is the same one when its group, address and name agree, so two cards that share a group and an address stay
  two through an export and an import, and importing the same file again adds nothing. A card of the file that has the
  address of a stored card with another name, and no counterpart in the file, is not added again: the preview says it was
  probably renamed here. The same card repeated in one file is added once.
- A page holds at most 40 widgets (500 in total). The preview counts what each destination page already holds, the
  Summary widgets a new page starts with and the page you choose, and lists every widget that does not fit as
  skipped, with the reason. The import writes exactly that plan; choosing another destination page updates the preview.
- Clock widgets are imported. Connected widgets appear as skipped in the preview and must be recreated with a
  connection you choose.
- Icons from other dashboards are kept only when Homora has an equivalent; the others are left empty with a warning.
- Widgets, monitoring settings and Docker links from Homepage and Dashy are not imported.

The formats were checked against those projects' documentation; real files may vary.

## Backup and restore

Create a consistent copy of the database (existing files are never overwritten):

```bash
bun run backup data/homora.sqlite backups/homora.sqlite
```

### What to keep

The database holds your cards, your [knowledge and runbooks](knowledge.md) with their history and runs, the administrator account (with its sessions) and encrypted connection credentials.
Copy these files next to it into a protected backup, and restore them under the same names:

| File                        | Purpose                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `<database>.key`            | The encryption key. Without it you must configure credentials again.                                         |
| `<database>.session-secret` | Needed to restore two-step verification. Absent if you set `HOMORA_SESSION_SECRET`; keep that value instead. |
| `<database>.proxmox`        | Used by the original Proxmox integration. May not exist.                                                     |
| `<database>.background`     | The background image. May not exist. `bun run backup` already copies it next to the database copy.           |
| `<database>.assets/`        | The wallpaper and icon libraries (a directory). May not exist. `bun run backup` copies it too.               |

A `.auth` file from earlier versions is no longer read and can be deleted. Keep the key as protected as the database.

### After a power cut

Homora writes to the disk in batches rather than on every save, which keeps the interface responsive and spares SD cards. If the machine loses power or the operating system crashes, the last few seconds of changes (a check result, a setting just saved) can be lost; the database itself stays intact. Restarting or stopping Homora alone loses nothing. Backups protect against everything else.

A copy made with `bun run backup` withdraws the consent to collect
[individual network devices](inventory.md#network-devices) and leaves out of the copy the traffic per client and the
whole [network event history](inventory.md#events-and-incidents): what came and went, access point changes and gaps.
Starting with `HOMORA_ALERT_RESTORE_MODE=true` does the same to the restored database. Devices stay, with the MAC
address, host name, address and access point last recorded for each, and so do their profiles and your topology links.
Turn collection on again where you still want it. [Interface traffic](inventory.md#traffic) names no client: it stays,
and so does its recording. Copying the database files by hand keeps the consent and the history as they were.

### Restore

Stop every Homora process using the database, keep the current database and use the backup as the source of a new
file, for example `bun run backup backups/homora.sqlite data/restored.sqlite`. Restore the matching keys beside the
new database. Point `HOMORA_DATABASE_PATH` at it and start Homora with `HOMORA_ALERT_RESTORE_MODE=true` so that
external alert delivery is paused before workers start. Homora cannot detect an old backup reliably: this mode must
be enabled explicitly on the first start of the restored database.

The pause survives restarts. Remove `HOMORA_ALERT_RESTORE_MODE` (or set it to `false`) and restart before making your
choice, so a later restart does not create another pause. In **Settings → Channels and defaults**, review the pending delivery and
follow-up counts and choose whether to resume or discard the restored work. Resuming may repeat notifications sent
after the backup; discarding cancels pending work from that snapshot, including its capacity alerts (the counts list them too). New alerts
are preserved. No notification, capacity alerts included, is sent while the pause lasts. During the pause,
channel tests and external alert delivery do not run. Backup files produced by the current `bun run backup` record their
creation time; older or externally produced backups may have an unknown date. Use your own backup records in that case.
Do a test restore before relying on a backup.

### Rehearse a restore

Before replacing anything, check a backup copy. From the command line, with the keys beside the copy:

```bash
bun run restore:rehearse backups/homora.sqlite
docker compose exec backend bun scripts/restore-rehearsal.mjs /app/data/backup.sqlite
```

In **Settings → Import, export and backup**, **Rehearse a restore** lists the backup copies kept in the same folder as
the database (`*.sqlite`, `*.sqlite3` or `*.db`, other than the database itself) and runs the same check. The screen
never takes a path: it only opens a copy it listed.

The check works on a private temporary copy that is deleted afterwards. It starts no integration, monitor or worker,
sends nothing, creates no key, does not write next to the original and prints no secret value. For each component it
says **OK**, **Warning**, **Missing** or **Incompatible**:

| Component      | What it checks                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| File           | The copy exists and can be read.                                                                             |
| Integrity      | SQLite's own integrity check passes.                                                                         |
| Migrations     | Current, older (it will be upgraded when Homora starts), or written by a newer version, which cannot open.   |
| Encryption key | The key file beside the copy opens a sample of the sealed values. Missing and different keys are told apart. |
| Session secret | Present or set in the environment when an account exists.                                                    |
| Pictures       | Every stored wallpaper or icon has its file in `<database>.assets/`.                                         |
| Pending alerts | Pending deliveries and follow-ups by type, and a warning when any is more than a day old.                    |

The command exits with 0 when the copy can be restored (with or without warnings), 1 when a component is missing or
incompatible, and 2 for a wrong command. A rehearsal is not a restore: it does not prove the copy matches your latest
data, and it tests only a sample of sealed values.

### Simulate a migration

**Backup** also lets you see what importing this installation into another one would do, before touching it. Choose
**Simulate into an empty destination**, or upload an export file of the destination to compare against it. Homora never
contacts the other installation, and nothing is written to either side.

The result uses the same planning as the import preview and shows how each item would end: **preserved**,
**deliberately omitted** (already at the destination) or **waiting for a choice** (a private address that needs your
consent, or a page that does not fit under the page limit). It also shows the counts here, there now and there
afterwards, what already exists at the destination, widgets that name a connection (which you link again there), the size
of the request and what a portable file never carries: credentials, integration connections, TLS exceptions, background
pictures, history and accounts.

### With Docker Compose

Use a new protected directory on the host (the commands do not overwrite backups):

```bash
mkdir -p backups/backup-2026-11-10
docker compose exec backend bun scripts/backup.mjs /app/data/homora.sqlite /app/data/backup.sqlite
docker compose cp backend:/app/data/backup.sqlite backups/backup-2026-11-10/homora.sqlite
docker compose cp backend:/app/data/homora.sqlite.key backups/backup-2026-11-10/homora.sqlite.key
docker compose cp backend:/app/data/homora.sqlite.session-secret backups/backup-2026-11-10/homora.sqlite.session-secret
docker compose cp backend:/app/data/homora.sqlite.proxmox backups/backup-2026-11-10/homora.sqlite.proxmox
```

Skip a copy if the file does not exist. Copy `homora.sqlite.background` and the `homora.sqlite.assets` directory the
same way if you use a background image, the wallpaper library or uploaded icons.

After restoring the database and its matching keys into the volume with the service stopped, start the restored
service once with `HOMORA_ALERT_RESTORE_MODE=true docker compose up -d`. Recreate it with the flag removed or set to
`false`, then make the choice in **Settings → Channels and defaults**. Apply the same setting to `compose.release.yml` if that is
the file used by your installation.

### Returning to an earlier version

Database migrations only go forward: an earlier release cannot open a database that a newer one has migrated. Before
upgrading, take a backup with the commands above. To go back, stop the service, restore that database **together with**
its keys, `<database>.background` and `<database>.assets/` from the same moment, and start the earlier image. Changes
made after the backup are lost, including themes, page looks, schedules and uploaded icons.
