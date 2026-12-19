import { resolve } from 'node:path';
import { rehearseRestore, type RehearsalComponent } from './rehearsal.js';

const WORDS: Record<RehearsalComponent['code'], string> = {
  'file-ok': 'the file was read',
  'file-missing': 'there is no file at this path',
  'file-unreadable': 'the file cannot be read or copied',
  'integrity-ok': 'the database file is intact',
  'integrity-failed': 'the file is not a healthy SQLite database',
  current: 'the schema matches this version',
  upgradable: 'older than this version; it will be upgraded when Homora starts',
  ahead: 'written by a newer Homora; this version cannot open it',
  diverged: 'the migration history does not match this version',
  empty: 'no migration history; this is not a Homora database',
  'key-ok': 'the key opens the sealed values that were tried',
  'key-not-needed': 'nothing in the database is sealed',
  'key-missing': 'sealed values exist and the key file is missing',
  'key-invalid': 'the key file is not a valid key',
  'key-mismatch': 'the key does not open the sealed values (a different key)',
  'key-unreadable': 'some sealed values could not be read',
  'session-ok': 'nothing needed or present',
  'session-missing':
    'the session secret is missing; two-step verification and sign-in will not carry over',
  'assets-ok': 'every stored picture is present',
  'assets-none': 'no stored pictures',
  'assets-missing': 'stored pictures are missing from the assets folder',
  'pending-none': 'no pending deliveries or follow-ups',
  'pending-recent': 'pending work is recent',
  unchecked: 'skipped: the backup is from an older version and does not have this data yet',
  'pending-old': 'pending work is more than a day old; review it before resuming delivery',
};

const line = (item: RehearsalComponent) => {
  const counts = item.counts
    ? ` (${Object.entries(item.counts)
        .map(([name, value]) => `${name} ${value}`)
        .join(', ')})`
    : '';
  return `${item.id.padEnd(15)}${item.status.padEnd(14)}${WORDS[item.code]}${counts}`;
};

/**
 * `bun run restore:rehearse <backup>`: checks a backup copy without restoring it. Exit 0 when it can be
 * restored (with or without warnings), 1 when a component is missing or incompatible, 2 on usage.
 */
export async function runRehearsalCommand(
  args: string[],
  print: (line: string) => void = console.log,
): Promise<number> {
  const path = args.find((arg) => !arg.startsWith('--'));
  if (!path || args.length !== 1) {
    print('Usage: node scripts/restore-rehearsal.mjs <backup-database>');
    print('Keep the matching <backup-database>.key, .session-secret and .assets beside it.');
    return 2;
  }
  const result = await rehearseRestore(resolve(path));
  print(
    result.verdict === 'ready'
      ? 'READY: this copy can be restored.'
      : result.verdict === 'ready-with-warnings'
        ? 'READY WITH WARNINGS: this copy can be restored; read the warnings first.'
        : 'NOT READY: this copy cannot be restored as it is.',
  );
  if (result.components.length > 1)
    print(
      result.backupCreatedAt
        ? `Backup created: ${result.backupCreatedAt}`
        : 'Backup created: unknown (older or external backup)',
    );
  for (const item of result.components) print(line(item));
  for (const item of result.pending)
    print(
      `  pending ${item.kind}: ${item.count}${item.oldestAt ? `, oldest ${new Date(item.oldestAt).toISOString()}` : ''}`,
    );
  print('Nothing was started, sent or changed: a private temporary copy was checked and deleted.');
  return result.verdict === 'not-ready' ? 1 : 0;
}
