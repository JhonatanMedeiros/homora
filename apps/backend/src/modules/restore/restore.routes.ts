import { readdir, stat } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { restore } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import { rehearseRestore } from './rehearsal.js';

const BACKUP_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}\.(sqlite|sqlite3|db)$/;

/**
 * The backup copies kept in the folder of the live database, where `bun run backup` and the Docker
 * guide put them. A name must be one of these: the screen never sends a path to open.
 */
async function listBackups(databasePath: string | undefined) {
  if (!databasePath) return [];
  const folder = dirname(databasePath);
  const live = basename(databasePath);
  const names = (await readdir(folder).catch(() => [])).filter(
    (name) => name !== live && BACKUP_NAME.test(name),
  );
  const found = await Promise.all(
    names.map(async (name) => {
      const info = await stat(join(folder, name)).catch(() => null);
      return info?.isFile() ? { name, bytes: info.size, modifiedAt: info.mtimeMs } : null;
    }),
  );
  return found
    .filter((item) => item !== null)
    .sort((a, b) => b.modifiedAt - a.modifiedAt || a.name.localeCompare(b.name));
}

/** Rehearse a restore from the screen: read-only, nothing started, nothing sent, nothing replaced. */
export function registerRestoreRoutes(
  app: FastifyInstance,
  { databasePath }: { databasePath?: string },
) {
  registerRoute(app, restore.backups, async () => ({ backups: await listBackups(databasePath) }));
  // The copy and the integrity check run in this process: one at a time keeps a repeated click
  // from stacking that work on the server.
  let running = false;
  registerRoute(app, restore.rehearse, async ({ body, reply }) => {
    if (running) return reply.code(409).send(errorBody('rehearsal-busy'));
    running = true;
    try {
      const chosen = (await listBackups(databasePath)).find((item) => item.name === body.name);
      if (!chosen || !databasePath) return reply.code(404).send(errorBody('backup-not-found'));
      return await rehearseRestore(join(dirname(databasePath), chosen.name));
    } finally {
      running = false;
    }
  });
}
