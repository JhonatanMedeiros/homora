import { createDecipheriv } from 'node:crypto';
import { chmod, copyFile, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { count, eq, min, ne, sql } from 'drizzle-orm';
import {
  alertDeliveryJobs,
  alertFollowUps,
  appearanceAssets,
  appSettings,
  capacityDeliveries,
  inspectMigrationHistory,
  notificationChannels,
  smtpSettings,
  syncDatabase,
  user,
} from '@homora/db';

export type { RehearsalComponent, RehearsalResult } from '@homora/contracts';
import type { RehearsalComponent, RehearsalResult } from '@homora/contracts';

/** A pending alert older than this is probably from before the backup, not from now. */
const OLD_PENDING_MS = 24 * 3_600_000;
const SAMPLE = 20;
const sealed = z.object({ iv: z.string(), tag: z.string(), data: z.string() });

/**
 * Runs one read of a table that an older backup may not have yet. `null` means the table or a column
 * is not there (the schema is older than this version), which the caller reports instead of guessing.
 */
function read<T>(query: () => T): T | null {
  try {
    return query();
  } catch {
    return null;
  }
}
const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

/** Whether `key` opens one sealed value. Nothing about the plaintext leaves this function. */
function opens(key: Buffer, value: z.infer<typeof sealed>) {
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(value.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(value.tag, 'base64'));
    decipher.update(Buffer.from(value.data, 'base64'));
    decipher.final();
    return true;
  } catch {
    return false;
  }
}

function sealedSample(db: DatabaseSync) {
  const orm = syncDatabase(db);
  const channels = read(() =>
    orm
      .select({ value: notificationChannels.secret })
      .from(notificationChannels)
      .where(ne(notificationChannels.secret, ''))
      .limit(SAMPLE)
      .all(),
  );
  const passwords = read(() =>
    orm
      .select({ value: smtpSettings.password })
      .from(smtpSettings)
      .where(sql`${smtpSettings.password} IS NOT NULL`)
      .limit(SAMPLE)
      .all(),
  );
  const values: z.infer<typeof sealed>[] = [];
  let unreadable = 0;
  for (const row of [...(channels ?? []), ...(passwords ?? [])]) {
    try {
      values.push(sealed.parse(JSON.parse(row.value ?? '') as unknown));
    } catch {
      unreadable++;
    }
  }
  return { values, unreadable };
}

async function keyComponent(db: DatabaseSync, base: string): Promise<RehearsalComponent> {
  const { values, unreadable } = sealedSample(db);
  if (values.length === 0 && unreadable === 0)
    return { id: 'key', status: 'ok', code: 'key-not-needed' };
  const key = await readFile(`${base}.key`).catch(() => null);
  if (!key)
    return {
      id: 'key',
      status: 'missing',
      code: 'key-missing',
      counts: { sealed: values.length + unreadable },
    };
  if (key.length !== 32) return { id: 'key', status: 'incompatible', code: 'key-invalid' };
  const failed = values.filter((value) => !opens(key, value)).length;
  if (failed > 0)
    return {
      id: 'key',
      status: 'incompatible',
      code: 'key-mismatch',
      counts: { checked: values.length, failed },
    };
  return unreadable > 0
    ? {
        id: 'key',
        status: 'warning',
        code: 'key-unreadable',
        counts: { checked: values.length, unreadable },
      }
    : { id: 'key', status: 'ok', code: 'key-ok', counts: { checked: values.length } };
}

async function assetsComponent(db: DatabaseSync, base: string): Promise<RehearsalComponent> {
  const ids = read(() =>
    syncDatabase(db)
      .select({ id: appearanceAssets.id })
      .from(appearanceAssets)
      .where(eq(appearanceAssets.staged, false))
      .all(),
  );
  if (ids === null) return { id: 'assets', status: 'warning', code: 'unchecked' };
  const present = await Promise.all(
    ids.map(
      ({ id }) => /^[A-Za-z0-9_-]+$/.test(id) && exists(join(`${base}.assets`, `${id}.webp`)),
    ),
  );
  const missing = present.filter((found) => !found).length;
  return missing > 0
    ? {
        id: 'assets',
        status: 'missing',
        code: 'assets-missing',
        counts: { missing, total: ids.length },
      }
    : {
        id: 'assets',
        status: 'ok',
        code: ids.length > 0 ? 'assets-ok' : 'assets-none',
        counts: { total: ids.length },
      };
}

async function sessionComponent(db: DatabaseSync, base: string): Promise<RehearsalComponent> {
  const accounts = read(() => syncDatabase(db).select({ id: user.id }).from(user).limit(1).all());
  if (accounts === null) return { id: 'session-secret', status: 'warning', code: 'unchecked' };
  if (
    accounts.length === 0 ||
    process.env.HOMORA_SESSION_SECRET ||
    (await exists(`${base}.session-secret`))
  )
    return { id: 'session-secret', status: 'ok', code: 'session-ok' };
  return { id: 'session-secret', status: 'warning', code: 'session-missing' };
}

function pendingComponent(db: DatabaseSync, now: number) {
  const orm = syncDatabase(db);
  const groups = [
    read(() =>
      orm
        .select({
          kind: sql<string>`'delivery:' || ${alertDeliveryJobs.kind}`,
          count: count(),
          oldestAt: min(alertDeliveryJobs.createdAt),
        })
        .from(alertDeliveryJobs)
        .where(eq(alertDeliveryJobs.state, 'pending'))
        .groupBy(alertDeliveryJobs.kind)
        .all(),
    ),
    read(() =>
      orm
        .select({
          kind: sql<string>`'follow-up:' || ${alertFollowUps.kind}`,
          count: count(),
          oldestAt: min(alertFollowUps.deadlineAt),
        })
        .from(alertFollowUps)
        .where(eq(alertFollowUps.state, 'pending'))
        .groupBy(alertFollowUps.kind)
        .all(),
    ),
    read(() =>
      orm
        .select({
          kind: sql<string>`'capacity'`,
          count: count(),
          oldestAt: min(capacityDeliveries.nextAttemptAt),
        })
        .from(capacityDeliveries)
        .where(eq(capacityDeliveries.status, 'pending'))
        .all()
        .filter((row) => row.count > 0),
    ),
  ];
  const pending: RehearsalResult['pending'] = groups.flatMap((group) => group ?? []);
  const total = pending.reduce((sum, item) => sum + item.count, 0);
  const old = pending.some(
    (item) => item.oldestAt !== null && now - item.oldestAt > OLD_PENDING_MS,
  );
  const component: RehearsalComponent = groups.includes(null)
    ? { id: 'pending', status: 'warning', code: 'unchecked', counts: { total } }
    : {
        id: 'pending',
        status: old ? 'warning' : 'ok',
        code: old ? 'pending-old' : total > 0 ? 'pending-recent' : 'pending-none',
        counts: { total },
      };
  return { component, pending };
}

const fail = (component: RehearsalComponent): RehearsalResult => ({
  verdict: 'not-ready',
  backupCreatedAt: null,
  components: [component],
  pending: [],
});

/**
 * Checks a backup the way a restore would use it, without restoring: the file is copied to a private
 * temporary folder and only the copy is opened. Nothing is started, nothing is sent, the original and
 * its folder are not written, and no secret value is read out. The key file is read, never created.
 */
export async function rehearseRestore(
  databasePath: string,
  options: { now?: number } = {},
): Promise<RehearsalResult> {
  const now = options.now ?? Date.now();
  if (
    !(await stat(databasePath).then(
      (s) => s.isFile(),
      () => false,
    ))
  )
    return fail({ id: 'file', status: 'missing', code: 'file-missing' });
  const work = await mkdtemp(join(tmpdir(), 'homora-rehearsal-'));
  let db: DatabaseSync | null = null;
  try {
    const copy = join(work, 'copy.sqlite');
    try {
      await copyFile(databasePath, copy);
      await chmod(copy, 0o600);
    } catch {
      return fail({ id: 'file', status: 'incompatible', code: 'file-unreadable' });
    }
    const components: RehearsalComponent[] = [{ id: 'file', status: 'ok', code: 'file-ok' }];
    try {
      db = new DatabaseSync(copy);
      const [check] = syncDatabase(db).all<{ integrity_check: string }>(
        sql`PRAGMA integrity_check`,
      );
      if (check?.integrity_check !== 'ok') throw new Error('integrity');
    } catch {
      return {
        verdict: 'not-ready',
        backupCreatedAt: null,
        components: [
          ...components,
          { id: 'integrity', status: 'incompatible', code: 'integrity-failed' },
        ],
        pending: [],
      };
    }
    components.push({ id: 'integrity', status: 'ok', code: 'integrity-ok' });
    const opened: DatabaseSync = db;
    const history = inspectMigrationHistory(opened);
    components.push({
      id: 'migrations',
      status:
        history.state === 'current' || history.state === 'upgradable'
          ? 'ok'
          : history.state === 'empty'
            ? 'missing'
            : 'incompatible',
      code: history.state,
      counts: { known: history.known, recorded: history.recorded },
    });
    const { component, pending } = pendingComponent(opened, now);
    components.push(
      await keyComponent(opened, databasePath),
      await sessionComponent(opened, databasePath),
      await assetsComponent(opened, databasePath),
      component,
    );
    const stamp = read(() =>
      syncDatabase(opened)
        .select({ value: appSettings.value })
        .from(appSettings)
        .where(eq(appSettings.key, 'alert_backup_created_at'))
        .get(),
    );
    const created = stamp && /^\d+$/.test(stamp.value) ? Number(stamp.value) : null;
    return {
      verdict: components.some((c) => c.status === 'missing' || c.status === 'incompatible')
        ? 'not-ready'
        : components.some((c) => c.status === 'warning')
          ? 'ready-with-warnings'
          : 'ready',
      backupCreatedAt:
        created && Number.isFinite(new Date(created).getTime())
          ? new Date(created).toISOString()
          : null,
      components,
      pending,
    };
  } finally {
    db?.close();
    await rm(work, { recursive: true, force: true });
  }
}
