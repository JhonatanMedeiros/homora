import { createDatabase, getSqliteHandle } from '@homora/db';
import { MAX_PAGES } from '@homora/shared';
import { expect, it } from 'vitest';
import { createServiceConfiguration } from '../service-configuration.js';
import { parseTransfer } from './index.js';

it('reports pages without room before writing and keeps the totals equal to the issues', () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    const target = createServiceConfiguration(sqlite);
    const existing = (sqlite.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n;
    const room = MAX_PAGES - existing;
    const names = Array.from({ length: room + 2 }, (_, index) => `Extra ${index + 1}`);
    const last = names.at(-1)!;
    const parsed = parseTransfer(
      JSON.stringify({
        version: 9,
        pages: names,
        groups: [{ name: 'OnLast', page: last, services: [] }],
      }),
    );
    const preview = target.previewImport(parsed).plan;
    expect(preview.summary.newPages).toBe(room);
    expect(
      preview.pages.filter((page) => page.status === 'no-room').map((page) => page.name),
    ).toEqual(names.slice(-2));
    expect(preview.issues.filter((issue) => issue.code === 'page-limit')).toHaveLength(2);
    expect(preview.summary.warnings).toBe(preview.issues.length);

    const applied = target.applyImport(parsed, { keepPrivate: false });
    if (applied.status !== 'applied') throw new Error('not applied');
    expect(applied.plan.summary).toEqual(preview.summary);
    expect(applied.plan.issues).toEqual(preview.issues);
    expect((sqlite.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n).toBe(
      MAX_PAGES,
    );
  } finally {
    database.close();
  }
});
