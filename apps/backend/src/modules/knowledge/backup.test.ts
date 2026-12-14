import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { backup, DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { knowledgeApp } from '../../test-support/knowledge-app.js';

const SCRIPT = fileURLToPath(new URL('../../../../../scripts/backup.mjs', import.meta.url));
const TABLES = [
  'knowledge_resolutions',
  'knowledge_runbooks',
  'knowledge_runbook_revisions',
  'knowledge_runbook_monitors',
  'knowledge_runs',
  'knowledge_incident_context',
  'knowledge_monitors',
];

it('keeps every knowledge record through a full backup and restore', async () => {
  const lab = await knowledgeApp();
  const dir = mkdtempSync(`${tmpdir()}/homora-knowledge-backup-`);
  try {
    const monitorId = await lab.service('Media', 'https://media.example');
    const incidentId = lab.incident(monitorId, 1000, 2000);
    await lab.call('POST', '/api/knowledge/resolutions', {
      incidentId,
      cause: 'storage',
      diagnosis: 'Full disk',
      solution: 'Freed space',
      prevention: '',
    });
    const book = (
      await lab.call('POST', '/api/knowledge/runbooks', {
        content: {
          title: 'Free space',
          purpose: '',
          applicability: '',
          instructions: '',
          steps: [{ title: 'Delete the cache', detail: '' }],
        },
        monitorIds: [monitorId],
      })
    ).json<{ id: number }>();
    await lab.call('POST', '/api/knowledge/runs', {
      runbookId: book.id,
      incidentId,
      startKey: 'backup-test-run-key',
    });
    const source = `${dir}/source.sqlite`;
    await backup(lab.sqlite, source);
    const restored = `${dir}/restored.sqlite`;
    const run = spawnSync(process.execPath, [SCRIPT, source, restored], { encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
    const copy = new DatabaseSync(restored, { readOnly: true });
    for (const table of TABLES) {
      const rows = lab.sqlite.prepare(`SELECT * FROM ${table}`).all();
      expect(rows.length, table).toBeGreaterThan(0);
      expect(copy.prepare(`SELECT * FROM ${table}`).all(), table).toEqual(rows);
    }
    expect(copy.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    copy.close();
  } finally {
    await lab.app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
