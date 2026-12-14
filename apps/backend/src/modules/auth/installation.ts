import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { readSetting, writeSetting } from '../../core/app-settings.js';

const KEY = 'installation_id';

/**
 * A random name for this database, made on first use and kept with it: a restored backup is the
 * same installation, a new database is another one.
 */
export function installationId(sqlite: DatabaseSync): string {
  const stored = readSetting(sqlite, KEY);
  if (stored) return stored;
  const created = randomUUID();
  writeSetting(sqlite, KEY, created);
  return created;
}
