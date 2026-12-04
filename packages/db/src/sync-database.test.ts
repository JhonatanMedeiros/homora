import { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { sqliteTable, integer, text } from 'drizzle-orm/sqlite-core';
import { expect, it } from 'vitest';
import { syncDatabase } from './sync-database.js';

const notes = sqliteTable('notes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  pinned: integer('pinned', { mode: 'boolean' }).notNull().default(false),
});

function connection() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(
    'CREATE TABLE notes (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0)',
  );
  return sqlite;
}

it('reads, writes and maps columns synchronously', () => {
  const sqlite = connection();
  const db = syncDatabase(sqlite);
  const created = db.insert(notes).values({ title: 'one', pinned: true }).returning().get();
  expect(created).toEqual({ id: 1, title: 'one', pinned: true });
  db.insert(notes).values({ title: 'two' }).run();
  expect(db.select().from(notes).all()).toEqual([
    { id: 1, title: 'one', pinned: true },
    { id: 2, title: 'two', pinned: false },
  ]);
  expect(db.select({ title: notes.title }).from(notes).where(eq(notes.id, 2)).get()).toEqual({
    title: 'two',
  });
  expect(db.select().from(notes).where(eq(notes.id, 9)).get()).toBeUndefined();
  expect(db.update(notes).set({ pinned: true }).where(eq(notes.id, 2)).run().changes).toBe(1);
  expect(db.delete(notes).where(eq(notes.pinned, true)).run().changes).toBe(2);
});

it('shares one database per connection and leaves transactions to the connection', () => {
  const sqlite = connection();
  expect(syncDatabase(sqlite)).toBe(syncDatabase(sqlite));
  sqlite.exec('BEGIN');
  syncDatabase(sqlite).insert(notes).values({ title: 'kept' }).run();
  sqlite.exec('ROLLBACK');
  expect(syncDatabase(sqlite).select().from(notes).all()).toEqual([]);
});
