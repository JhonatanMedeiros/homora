import { createDatabase, getSqliteHandle } from '@homora/db';
import { MAX_WIDGETS_PER_PAGE } from '@homora/shared';
import { expect, it } from 'vitest';
import { createServiceConfiguration } from '../service-configuration.js';
import { parseTransfer } from './index.js';

const clocks = (page: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    page,
    type: 'clock',
    name: `Clock ${index + 1}`,
    config: { hourFormat: 'auto', timeZone: 'UTC', seconds: false, date: true },
  }));
const document = (count: number, page = 'Travel') =>
  parseTransfer(
    JSON.stringify({ version: 9, groups: [], pages: [page], widgets: clocks(page, count) }),
  );
const onPage = (sqlite: ReturnType<typeof getSqliteHandle>, name: string) =>
  (
    sqlite
      .prepare(
        'SELECT COUNT(*) AS n FROM page_widgets w JOIN pages p ON p.id=w.page_id WHERE p.name=?',
      )
      .get(name) as { n: number }
  ).n;
const limitIssues = (plan: { issues: { code: string }[] }) =>
  plan.issues.filter((issue) => issue.code === 'widget-limit');

// A new page starts with 12 Summary widgets of its own, so 28 more fill its 40 places.
it.each([
  [27, 27, 0],
  [28, 28, 0],
  [29, 28, 1],
  [32, 28, 4],
])(
  'a new page with %i clocks: preview and write agree on %i created, %i omitted',
  (count, created, omitted) => {
    const database = createDatabase(':memory:');
    try {
      const sqlite = getSqliteHandle(database.db);
      const target = createServiceConfiguration(sqlite);
      const parsed = document(count);
      const preview = target.previewImport(parsed).plan;
      expect(preview.summary.newWidgets).toBe(created);
      expect(limitIssues(preview)).toHaveLength(omitted);
      expect(preview.widgets.filter((widget) => widget.status === 'skipped')).toHaveLength(omitted);
      const applied = target.applyImport(parsed, { keepPrivate: false });
      if (applied.status !== 'applied') throw new Error('not applied');
      expect(applied.widgetsCreated).toBe(created);
      expect(applied.plan.summary.newWidgets).toBe(created);
      expect(limitIssues(applied.plan)).toHaveLength(omitted);
      expect(onPage(sqlite, 'Travel')).toBe(12 + created);
      expect(onPage(sqlite, 'Travel')).toBeLessThanOrEqual(MAX_WIDGETS_PER_PAGE);
    } finally {
      database.close();
    }
  },
);

it('budgets an existing page and a chosen target by what they already hold', () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    const target = createServiceConfiguration(sqlite);
    const home = sqlite.prepare('SELECT id,name FROM pages LIMIT 1').get() as {
      id: number;
      name: string;
    };
    const held = onPage(sqlite, home.name);
    const room = MAX_WIDGETS_PER_PAGE - held;
    const parsed = document(room + 3, 'Elsewhere');
    // Sent to the chosen page, the file's widgets compete for that page's free places.
    const preview = target.previewImport(parsed, home.id).plan;
    expect(preview.summary.newWidgets).toBe(room);
    expect(limitIssues(preview)).toHaveLength(3);
    const applied = target.applyImport(parsed, { keepPrivate: false, pageId: home.id });
    if (applied.status !== 'applied') throw new Error('not applied');
    expect(applied.widgetsCreated).toBe(room);
    expect(onPage(sqlite, home.name)).toBe(MAX_WIDGETS_PER_PAGE);
  } finally {
    database.close();
  }
});
