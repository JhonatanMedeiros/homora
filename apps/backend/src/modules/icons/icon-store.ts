import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import { appearanceAssets, monitors, services, syncDatabase } from '@homora/db';
import { ASSET_ID, type IconUse } from '@homora/shared';
import type { ProcessedIcon } from './icon-processing.js';

export type IconRow = typeof appearanceAssets.$inferSelect;

const values = (icon: ProcessedIcon) => ({
  sha256: icon.sha256,
  width: icon.width,
  height: icon.height,
  bytes: icon.data.length,
  originalBytes: icon.originalBytes,
  average: icon.average,
});

/** Icons share the table and the directory of the wallpapers, told apart by their kind. */
export function createIconStore(sqlite: DatabaseSync, directory: string) {
  const db = syncDatabase(sqlite);
  const isIcon = eq(appearanceAssets.kind, 'icon');
  const byId = (id: string) => and(eq(appearanceAssets.id, id), isIcon);
  const file = (id: string) => {
    if (!ASSET_ID.test(id)) throw new Error('Invalid asset id.');
    return join(directory, `${id}.webp`);
  };

  return {
    list: (): IconRow[] => db.select().from(appearanceAssets).where(isIcon).all(),
    get: (id: string): IconRow | undefined =>
      db.select().from(appearanceAssets).where(byId(id)).get(),
    insert(id: string, name: string, icon: ProcessedIcon) {
      db.insert(appearanceAssets)
        .values({ id, kind: 'icon', label: name, ...values(icon), createdAt: Date.now() })
        .run();
    },
    update(id: string, changes: { name?: string; icon?: ProcessedIcon }) {
      db.update(appearanceAssets)
        .set({
          ...(changes.name === undefined ? {} : { label: changes.name }),
          ...(changes.icon ? values(changes.icon) : {}),
        })
        .where(byId(id))
        .run();
    },
    delete(id: string) {
      db.delete(appearanceAssets).where(byId(id)).run();
    },
    /** The cards that show each value of `icon`. */
    uses(): Map<string, IconUse[]> {
      const uses = new Map<string, IconUse[]>();
      const rows = db
        .select({ id: services.id, name: monitors.name, icon: services.icon })
        .from(services)
        .innerJoin(monitors, eq(monitors.id, services.id))
        .all();
      for (const { id, name, icon } of rows)
        uses.set(icon, [...(uses.get(icon) ?? []), { id, name }]);
      return uses;
    },
    serviceExists: (id: number) =>
      db.select({ id: services.id }).from(services).where(eq(services.id, id)).get() !== undefined,
    assign(serviceId: number, icon: string) {
      db.update(services).set({ icon }).where(eq(services.id, serviceId)).run();
    },
    reassign(from: string, to: string) {
      db.update(services).set({ icon: to }).where(eq(services.icon, from)).run();
    },
    /** Written whole under a temporary name; `commit` puts it in place. */
    async stageFile(id: string, data: Buffer) {
      await mkdir(directory, { recursive: true });
      const temporary = `${file(id)}.${randomBytes(6).toString('hex')}.tmp`;
      await writeFile(temporary, data, { mode: 0o600 });
      return {
        commit: () => rename(temporary, file(id)),
        discard: () => rm(temporary, { force: true }),
      };
    },
    remove: (id: string) => rm(file(id), { force: true }),
    async read(id: string): Promise<Buffer | null> {
      try {
        return await readFile(file(id));
      } catch {
        return null;
      }
    },
  };
}

export type IconStore = ReturnType<typeof createIconStore>;
