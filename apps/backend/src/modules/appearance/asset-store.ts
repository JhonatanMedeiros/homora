import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, inArray, lt } from 'drizzle-orm';
import { appearanceAssets, syncDatabase } from '@homora/db';
import { ASSET_ID, type AssetFacts } from '@homora/shared';
import type { ProcessedImage } from './background-image.js';

/** An upload nobody saved is removed after this long. */
const STAGED_LIFETIME_MS = 24 * 60 * 60 * 1000;
/** Uploads waiting for a save; beyond this the oldest one gives way. */
const STAGED_MAX = 20;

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
  const row = (id: string) =>
    db.select().from(appearanceAssets).where(eq(appearanceAssets.id, id)).get();
  const forget = async (id: string) => {
    db.delete(appearanceAssets).where(eq(appearanceAssets.id, id)).run();
    await rm(file(id), { force: true });
  };

  /** Removes abandoned uploads, and the oldest ones beyond the limit. */
  const purgeStaged = async (keep = STAGED_MAX) => {
    const staged = eq(appearanceAssets.staged, true);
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

  return {
    purgeStaged,
    row,
    facts(id: string): AssetFacts | undefined {
      const stored = row(id);
      if (!stored) return undefined;
      const { average, width, height, bytes, originalBytes } = stored;
      return { id, average, width, height, bytes, originalBytes };
    },
    /** Writes the file first, then the row: an interruption leaves at most an unused file. */
    async stage(image: ProcessedImage): Promise<AssetFacts> {
      await purgeStaged(STAGED_MAX - 1);
      const id = image.name.slice(0, -'.webp'.length);
      await mkdir(directory, { recursive: true });
      const temporary = `${file(id)}.${randomBytes(6).toString('hex')}.tmp`;
      await writeFile(temporary, image.data, { mode: 0o600 });
      await rename(temporary, file(id));
      const { average, width, height, bytes, originalBytes } = image;
      db.insert(appearanceAssets)
        .values({
          id,
          kind: 'wallpaper',
          sha256: createHash('sha256').update(image.data).digest('hex'),
          average,
          width,
          height,
          bytes,
          originalBytes,
          staged: true,
          createdAt: now(),
        })
        .run();
      return { id, average, width, height, bytes, originalBytes };
    },
    /** Marks uploads as used by saved content. Call it inside the transaction of that save. */
    keep(ids: readonly string[]) {
      if (ids.length === 0) return;
      db.update(appearanceAssets)
        .set({ staged: false })
        .where(inArray(appearanceAssets.id, [...ids]))
        .run();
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
