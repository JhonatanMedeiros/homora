import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createServiceConfiguration } from '../service-configuration.js';
import { parseTransfer, serializeConfiguration } from './index.js';

const withTarget = (run: (target: ReturnType<typeof createServiceConfiguration>) => void) => {
  const database = createDatabase(':memory:');
  try {
    run(createServiceConfiguration(getSqliteHandle(database.db)));
  } finally {
    database.close();
  }
};

const card = (name: string, url = 'https://same.example/') => ({ name, url });
const file = (...cards: { name: string; url: string }[]) =>
  parseTransfer(JSON.stringify({ version: 9, groups: [{ name: 'Lab', services: cards }] }));
const names = (target: ReturnType<typeof createServiceConfiguration>) =>
  target
    .listServices()
    .map((service) => service.name)
    .sort();

it('keeps two cards that share a group and an address but have different names', () =>
  withTarget((target) => {
    const parsed = file(card('Demo'), card('Same URL'));
    expect(target.previewImport(parsed).plan.summary.newServices).toBe(2);
    target.applyImport(parsed, { keepPrivate: false });
    expect(names(target)).toEqual(['Demo', 'Same URL']);
  }));

it('importing the same file again adds nothing', () =>
  withTarget((target) => {
    const parsed = file(card('Demo'), card('Same URL'));
    target.applyImport(parsed, { keepPrivate: false });
    expect(target.previewImport(parsed).plan.summary.newServices).toBe(0);
    target.applyImport(parsed, { keepPrivate: false });
    expect(names(target)).toEqual(['Demo', 'Same URL']);
  }));

it('survives an export and an import into an empty installation', () =>
  withTarget((source) => {
    source.applyImport(file(card('Demo'), card('Same URL')), { keepPrivate: false });
    const exported = serializeConfiguration([{ name: 'Lab' }], source.listServices(), 'json');
    withTarget((empty) => {
      empty.applyImport(parseTransfer(exported), { keepPrivate: false });
      expect(names(empty)).toEqual(['Demo', 'Same URL']);
    });
  }));

it('adds only the card that is missing next to one already there', () =>
  withTarget((target) => {
    target.applyImport(file(card('Demo')), { keepPrivate: false });
    const parsed = file(card('Demo'), card('Same URL'));
    expect(target.previewImport(parsed).plan.summary.newServices).toBe(1);
    target.applyImport(parsed, { keepPrivate: false });
    expect(names(target)).toEqual(['Demo', 'Same URL']);
  }));

it('does not add a renamed card again and says why', () =>
  withTarget((target) => {
    target.applyImport(file(card('Old name')), { keepPrivate: false });
    const parsed = file(card('New name'));
    const { plan } = target.previewImport(parsed);
    expect(plan.summary.newServices).toBe(0);
    expect(plan.issues.map((issue) => issue.code)).toContain('service-name-differs');
    target.applyImport(parsed, { keepPrivate: false });
    expect(names(target)).toEqual(['Old name']);
  }));

it('still collapses the same card repeated in one file', () =>
  withTarget((target) => {
    const parsed = file(card('Demo'), card('Demo'));
    expect(target.previewImport(parsed).plan.issues.map((issue) => issue.code)).toContain(
      'duplicate-in-file',
    );
    target.applyImport(parsed, { keepPrivate: false });
    expect(names(target)).toEqual(['Demo']);
  }));
