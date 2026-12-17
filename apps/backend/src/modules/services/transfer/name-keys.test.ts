import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createPages } from '../../pages/pages.js';
import { createServiceConfiguration } from '../service-configuration.js';
import { parseTransfer } from './index.js';

const withDatabase = (run: (sqlite: ReturnType<typeof getSqliteHandle>) => void) => {
  const database = createDatabase(':memory:');
  try {
    run(getSqliteHandle(database.db));
  } finally {
    database.close();
  }
};

it.each([
  ['an accented capital and its lowercase', 'Área', 'área'],
  ['plain letters', 'Garage', 'garage'],
  ['the same accent composed two ways', '\u00C1rea', 'A\u0301rea'],
])('refuses a second page named like the first by %s', (_name, first, second) =>
  withDatabase((sqlite) => {
    const pages = createPages(sqlite);
    expect(pages.create(first).ok).toBe(true);
    expect(pages.create(second)).toEqual({ ok: false, code: 'page-exists' });
    const other = pages.create('Other');
    if (!other.ok) throw new Error('not created');
    expect(pages.rename(other.value.id, second)).toEqual({ ok: false, code: 'page-exists' });
  }),
);

it('refuses a second link type named like the first by accent and case', () =>
  withDatabase((sqlite) => {
    const target = createServiceConfiguration(sqlite);
    expect(target.createLinkType('Área', 'neutral').ok).toBe(true);
    expect(target.createLinkType('área', 'neutral')).toEqual({
      ok: false,
      code: 'link-type-exists',
    });
  }));

it('reports stored pages that collide without merging their content', () =>
  withDatabase((sqlite) => {
    // Stored before the check existed: the database index alone accepted both.
    sqlite.prepare('INSERT INTO pages(name,position) VALUES(?,?)').run('Área', 50);
    sqlite.prepare('INSERT INTO pages(name,position) VALUES(?,?)').run('área', 51);
    const target = createServiceConfiguration(sqlite);
    const parsed = parseTransfer(JSON.stringify({ version: 9, pages: ['área'], groups: [] }));
    const plan = target.previewImport(parsed).plan;
    expect(plan.issues.map((issue) => issue.code)).toContain('page-name-collision');
    expect(plan.summary.newPages).toBe(0);
    target.applyImport(parsed, { keepPrivate: false });
    expect(
      (
        sqlite.prepare("SELECT COUNT(*) AS n FROM pages WHERE name IN ('Área','área')").get() as {
          n: number;
        }
      ).n,
    ).toBe(2);
  }));
