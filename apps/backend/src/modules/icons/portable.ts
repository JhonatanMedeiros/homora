/**
 * An id means nothing in another installation: a configuration file names an uploaded icon by the
 * content of its picture, and an import only uses an icon that holds that very content.
 */
import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { appearanceAssets, syncDatabase } from '@homora/db';
import { PORTABLE_ICON, uploadedIconId } from '@homora/shared';

export function createPortableIcons(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  const icons = () =>
    db
      .select({ id: appearanceAssets.id, sha256: appearanceAssets.sha256 })
      .from(appearanceAssets)
      .where(eq(appearanceAssets.kind, 'icon'))
      .all();
  return {
    /** The value a file carries; other kinds of icon pass unchanged. */
    toFile(icon: string): string {
      const id = uploadedIconId(icon);
      if (id === null) return icon;
      const found = icons().find((row) => row.id === id);
      return found ? `upload-sha256:${found.sha256}` : '';
    },
    /** The value to store, or null when this installation has no icon with that content. */
    fromFile(icon: string): string | null {
      const sha256 = PORTABLE_ICON.exec(icon)?.[1];
      if (!sha256) return icon;
      const found = icons().find((row) => row.sha256 === sha256);
      return found ? `upload:${found.id}` : null;
    },
  };
}
