import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createProposalRegistry, defineProposalHandler } from './proposals-engine.js';

function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(
    'CREATE TABLE config_version (id INTEGER PRIMARY KEY, version INTEGER); INSERT INTO config_version VALUES (1, 0); CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)',
  );
  return db;
}
const version = (db: DatabaseSync) =>
  z.object({ version: z.number() }).parse(db.prepare('SELECT version FROM config_version').get())
    .version;

const note = defineProposalHandler({
  kind: 'note',
  change: z.strictObject({ text: z.string().min(1) }),
  independent: () => true,
  apply: (db, change) =>
    Number(db.prepare('INSERT INTO notes (text) VALUES (?)').run(change.text).lastInsertRowid),
});
const request = defineProposalHandler({
  kind: 'request',
  change: z.strictObject({ subject: z.string() }),
  apply: () => 0,
  bumpsVersion: false,
});

describe('proposal registry', () => {
  const registry = createProposalRegistry([note, request]);

  it('validates changes against the handler of their kind', () => {
    expect(registry.changeSchema.safeParse({ kind: 'note', change: { text: 'x' } }).success).toBe(
      true,
    );
    expect(
      registry.changeSchema.safeParse({ kind: 'note', change: { subject: 'x' } }).success,
    ).toBe(false);
    expect(registry.changeSchema.safeParse({ kind: 'other', change: {} }).success).toBe(false);
    expect(registry.kinds()).toEqual(['note', 'request']);
  });

  it('applies a change, returns the affected row and raises the version unless told not to', () => {
    const db = database();
    expect(registry.apply(db, { kind: 'note', change: { text: 'hello' } })).toBe(1);
    expect(version(db)).toBe(1);
    expect(registry.apply(db, { kind: 'request', change: { subject: 'later' } })).toBe(0);
    expect(version(db)).toBe(1);
  });

  it('re-validates at apply time and asks the handler whether a change is independent', () => {
    const db = database();
    expect(() => registry.apply(db, { kind: 'note', change: { text: '' } })).toThrow(/Too small/u);
    expect(version(db)).toBe(0);
    expect(registry.isIndependent({ kind: 'note', change: { text: 'x' } })).toBe(true);
    expect(registry.isIndependent({ kind: 'request', change: { subject: 'x' } })).toBe(false);
    expect(registry.isIndependent()).toBe(false);
  });

  it('refuses two handlers for one kind', () => {
    expect(() => createProposalRegistry([note, note])).toThrow(/Duplicate/u);
  });
});
