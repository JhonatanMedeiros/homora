import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, inArray, lt, sql } from 'drizzle-orm';
import { appearanceAssets, syncDatabase } from '@homora/db';
import { ASSET_ID, type AssetFacts, type LibraryEntry } from '@homora/shared';
import type { ProcessedImage } from './background-image.js';

/** An upload nobody saved is removed after this long. */
const STAGED_LIFETIME_MS = 24 * 60 * 60 * 1000;
/** Uploads waiting for a save; beyond this the oldest one gives way. */
const STAGED_MAX = 20;

/** What was measured about a stored picture; reading it needs no access to the files. */
export function assetFacts(sqlite: DatabaseSync, id: string): AssetFacts | undefined {
  const stored = syncDatabase(sqlite)
    .select()
    .from(appearanceAssets)
    .where(and(eq(appearanceAssets.id, id), eq(appearanceAssets.kind, 'wallpaper')))
    .get();
  if (!stored) return undefined;
  const { average, width, height, bytes, originalBytes } = stored;
  return { id, average, width, height, bytes, originalBytes };
}

/** The pictures kept for reuse: those arranged first, in their order, then by age. */
export function libraryEntries(sqlite: DatabaseSync): LibraryEntry[] {
  const { id, label, position, createdAt, kind, staged } = appearanceAssets;
  return syncDatabase(sqlite)
    .select({ id, label })
    .from(appearanceAssets)
    .where(and(eq(kind, 'wallpaper'), eq(staged, false)))
    .orderBy(sql`${position} IS NULL`, asc(position), asc(createdAt), asc(id))
    .all();
}

/**
 * The pictures next to the database, in `<database>.assets/`, one file per id. The rows hold what
 * was measured. An id is the only thing that ever becomes a path, and only when it has the shape
 * the server itself generates.
 */
export function createAssetStore(sqlite: DatabaseSync, directory: string, now = Date.now) {
  const db = syncDatabase(sqlite);
  const file = (id: string) => {
    if (!ASSET_ID.test(id)) throw new Error('Invalid asset id.');
    return join(directory, `${id}.webp`);
  };
  // Icons live in the same table and directory; this store sees only the wallpapers.
  const wallpaper = eq(appearanceAssets.kind, 'wallpaper');
  const row = (id: string) =>
    db
      .select()
      .from(appearanceAssets)
      .where(and(eq(appearanceAssets.id, id), wallpaper))
      .get();
  const forget = async (id: string) => {
    db.delete(appearanceAssets).where(eq(appearanceAssets.id, id)).run();
    await rm(file(id), { force: true });
  };

  /** Removes abandoned uploads, and the oldest ones beyond the limit. */
  const purgeStaged = async (keep = STAGED_MAX) => {
    const staged = and(eq(appearanceAssets.staged, true), wallpaper);
    const expired = db
      .select({ id: appearanceAssets.id })
      .from(appearanceAssets)
      .where(and(staged, lt(appearanceAssets.createdAt, now() - STAGED_LIFETIME_MS)))
      .all();
    await Promise.all(expired.map(({ id }) => forget(id)));
    const waiting = db
      .select({ id: appearanceAssets.id })
      .from(appearanceAssets)
      .where(staged)
      .orderBy(asc(appearanceAssets.createdAt))
      .all();
    await Promise.all(
      waiting.slice(0, Math.max(0, waiting.length - keep)).map(({ id }) => forget(id)),
    );
  };

  const write = async (id: string, data: Buffer) => {
    await mkdir(directory, { recursive: true });
    const temporary = `${file(id)}.${randomBytes(6).toString('hex')}.tmp`;
    await writeFile(temporary, data, { mode: 0o600 });
    await rename(temporary, file(id));
  };
  const insert = (facts: AssetFacts, data: Buffer) => {
    db.insert(appearanceAssets)
      .values({
        ...facts,
        kind: 'wallpaper',
        sha256: createHash('sha256').update(data).digest('hex'),
        staged: true,
        createdAt: now(),
      })
      .run();
  };

  return {
    purgeStaged,
    row,
    facts: (id: string) => assetFacts(sqlite, id),
    /**
     * Copies the background of an earlier release into the library, under its own id, so that a
     * theme can refer to it after the installation's own look has moved on.
     */
    async adopt(facts: AssetFacts, data: Buffer) {
      await write(facts.id, data);
      if (!row(facts.id)) insert(facts, data);
    },
    /** Writes the file first, then the row: an interruption leaves at most an unused file. */
    async stage(image: ProcessedImage): Promise<AssetFacts> {
      await purgeStaged(STAGED_MAX - 1);
      const { data, average, width, height, bytes, originalBytes } = image;
      const id = image.name.slice(0, -'.webp'.length);
      const facts = { id, average, width, height, bytes, originalBytes };
      await write(id, data);
      insert(facts, data);
      return facts;
    },
    /** Marks uploads as used by saved content. Call it inside the transaction of that save. */
    keep(ids: readonly string[]) {
      if (ids.length === 0) return;
      db.update(appearanceAssets)
        .set({ staged: false })
        .where(inArray(appearanceAssets.id, [...ids]))
        .run();
    },
    /**
     * Stores the order and names of the library and drops the rows left out. Call it inside the
     * transaction of a save, and remove the returned files once that has committed.
     */
    arrange(before: readonly LibraryEntry[], after: readonly LibraryEntry[]): string[] {
      for (const [position, { id, label }] of after.entries())
        db.update(appearanceAssets)
          .set({ label, position, staged: false })
          .where(eq(appearanceAssets.id, id))
          .run();
      const kept = new Set(after.map((entry) => entry.id));
      const removed = before.map((entry) => entry.id).filter((id) => !kept.has(id));
      if (removed.length > 0)
        db.delete(appearanceAssets).where(inArray(appearanceAssets.id, removed)).run();
      return removed;
    },
    async removeFiles(ids: readonly string[]) {
      await Promise.all(ids.map((id) => rm(file(id), { force: true })));
    },
    async read(id: string): Promise<Buffer | null> {
      try {
        return await readFile(file(id));
      } catch {
        // A missing file simply means the picture is not shown.
        return null;
      }
    },
  };
}

export type AssetStore = ReturnType<typeof createAssetStore>;
