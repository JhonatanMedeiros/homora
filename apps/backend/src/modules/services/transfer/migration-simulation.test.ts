import type { Service } from '@homora/shared';
import { MAX_PAGES } from '@homora/shared';
import { describe, expect, it } from 'vitest';
import { buildConfigurationDocument, renderConfiguration } from './index.js';
import { simulateMigration } from './migration-simulation.js';

const card = (patch: Partial<Service>): Service => ({
  id: 1,
  name: 'Wiki',
  url: 'https://wiki.example.test/',
  category: 'Docs',
  description: '',
  icon: '',
  position: 0,
  allowPrivate: false,
  ...patch,
});
const file = (
  services: Service[],
  extra: Parameters<typeof buildConfigurationDocument>[2] = {},
  groups: { name: string; page?: string }[] = [{ name: 'Docs' }],
) => renderConfiguration(buildConfigurationDocument(groups, services, extra), 'json');
const outcomes = (result: ReturnType<typeof simulateMigration>) =>
  result.items.map((item) => [item.kind, item.name, item.outcome, item.reason]);

describe('migration simulation at the source', () => {
  const source = file([
    card({ id: 1, name: 'Wiki' }),
    card({ id: 2, name: 'NAS', url: 'http://192.168.1.20:5000/', allowPrivate: true }),
  ]);

  it('into an empty destination preserves everything and asks consent for private networks', () => {
    const result = simulateMigration(source, { kind: 'empty' });
    expect(result.counts.source).toMatchObject({ groups: 1, services: 2 });
    expect(result.counts.destinationBefore).toMatchObject({ groups: 0, services: 0 });
    expect(result.counts.destinationAfter).toMatchObject({ groups: 1, services: 2 });
    expect(outcomes(result)).toEqual(
      expect.arrayContaining([
        ['group', 'Docs', 'preserved', 'new'],
        ['card', 'Wiki', 'preserved', 'new'],
        ['card', 'NAS', 'pending', 'private-network'],
      ]),
    );
    expect(result.totals).toEqual({ preserved: 2, omitted: 0, pending: 1 });
    expect(result.collisions).toEqual([]);
    expect(result.request).toMatchObject({ fits: true, blocked: false });
  });

  it('against a destination that has the same cards, lists collisions and omits duplicates', () => {
    const destination = file([card({ id: 9, name: 'Wiki' })]);
    const result = simulateMigration(source, { kind: 'file', content: destination });
    expect(result.counts.destinationBefore.services).toBe(1);
    expect(result.counts.destinationAfter.services).toBe(2);
    expect(outcomes(result)).toContainEqual(['card', 'Wiki', 'omitted', 'already-there']);
    expect(result.collisions).toContainEqual({ kind: 'card', name: 'Wiki', group: 'Docs' });
    expect(result.collisions).toContainEqual({ kind: 'group', name: 'Docs', group: null });
  });

  it('keeps two cards with the same group and address but different names apart', () => {
    const twins = file([card({ id: 1, name: 'Wiki' }), card({ id: 2, name: 'Wiki (admin)' })]);
    const result = simulateMigration(twins, {
      kind: 'file',
      content: file([card({ id: 1, name: 'Wiki' })]),
    });
    expect(result.totals).toMatchObject({ preserved: 1, omitted: 1 });
    expect(result.counts.destinationAfter.services).toBe(2);
  });

  it('reports the destination pages, and what has no room as waiting for a choice', () => {
    const names = Array.from({ length: MAX_PAGES }, (_, index) => `Page ${index}`);
    const full = file([], { pages: names });
    const incoming = file([card({ id: 1 })], { pages: ['Brand new'] }, [
      { name: 'Docs', page: 'Brand new' },
    ]);
    const result = simulateMigration(incoming, { kind: 'file', content: full });
    expect(result.pages).toEqual([{ name: 'Brand new', status: 'no-room' }]);
    expect(outcomes(result)).toContainEqual(['page', 'Brand new', 'pending', 'page-limit']);
    const empty = simulateMigration(incoming, { kind: 'empty' });
    expect(empty.pages).toEqual([{ name: 'Brand new', status: 'new' }]);
  });

  it('lists widgets that name a connection as items without a link at the destination', () => {
    const withWidget = file([card({ id: 1 })], {
      pages: ['Home'],
      widgets: [
        { page: 'Home', type: 'clock', name: 'Clock', config: {} },
        {
          page: 'Home',
          type: 'proxmox',
          name: 'Media',
          config: {},
          source: { type: 'proxmox', name: 'Cluster' },
        },
      ],
    });
    const result = simulateMigration(withWidget, { kind: 'empty' });
    expect(result.unlinked).toEqual([{ kind: 'widget-connection', name: 'Media', page: 'Home' }]);
  });

  it('always lists what a portable file never carries', () => {
    const result = simulateMigration(source, { kind: 'empty' });
    expect(result.notCarried).toEqual(
      expect.arrayContaining([
        'credentials',
        'connections',
        'tls-exceptions',
        'background',
        'history',
      ]),
    );
  });

  it('measures the request and stops there when it would be refused', () => {
    const huge = file([card({ id: 1, description: 'x'.repeat(2_000_000) })]);
    const result = simulateMigration(huge, { kind: 'empty' });
    expect(result.request).toMatchObject({ fits: false, blocked: true });
    expect(result.request.bytes).toBeGreaterThan(2_000_000);
    expect(result.items).toEqual([]);
  });

  it('refuses a destination file that is not a Homora export instead of guessing', () => {
    expect(() => simulateMigration(source, { kind: 'file', content: '{ nope' })).toThrow(
      'not a readable Homora export',
    );
  });
});
