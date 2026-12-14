/** What can be done with the icon library; each change is all or nothing. */
import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  ICON_LIBRARY_MAX,
  normalizeIcon,
  parseIconName,
  sameIconName,
  uploadedIconId,
  type IconCandidate,
  type IconChoice,
  type IconFile,
  type IconRejection,
  type IconUse,
  type IconView,
} from '@homora/shared';
import { bumpConfigVersion } from '../../core/config-version.js';
import { readBatch, type BatchItem } from './batch.js';
import { toneOf, type ProcessedIcon } from './icon-processing.js';
import type { IconRow, IconStore } from './icon-store.js';

export type IconRefusal =
  | { ok: false; reason: 'icon-name' | 'icon-limit' | 'not-found' | 'invalid-data' }
  | { ok: false; reason: 'icon-rejected'; rejection: IconRejection }
  | { ok: false; reason: 'icon-in-use'; uses: IconUse[] };

type Result = { ok: true } | IconRefusal;

const dataUrl = (data: Buffer) => `data:image/webp;base64,${data.toString('base64')}`;
const reference = (id: string) => `upload:${id}`;
const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

const described = (row: IconRow) => ({ id: row.id, name: row.label });

/** How one processed file stands against the library and the files before it. */
function candidate(item: BatchItem, rows: IconRow[], earlier: BatchItem[]): IconCandidate {
  const { key, name } = item;
  if ('reason' in item) return { key, name, status: 'rejected', reason: item.reason };
  const preview = dataUrl(item.icon.data);
  const same = rows.find((row) => row.sha256 === item.icon.sha256);
  const repeated = earlier.some(
    (other) => 'icon' in other && other.icon.sha256 === item.icon.sha256,
  );
  if (same || repeated)
    return { key, name, status: 'duplicate', preview, ...(same && { existing: described(same) }) };
  const named = rows.find((row) => sameIconName(row.label, name));
  const sharesName = earlier.some((other) => 'icon' in other && sameIconName(other.name, name));
  if (named || sharesName)
    return {
      key,
      name,
      status: 'collision',
      preview,
      ...(named && { existing: described(named) }),
    };
  return { key, name, status: 'valid', preview };
}

export function createIconLibrary(sqlite: DatabaseSync, store: IconStore) {
  const inTransaction = (work: () => void) => {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      work();
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  };
  const taken = (name: string, except?: string) =>
    store.list().some((row) => row.id !== except && sameIconName(row.label, name));

  function view(): IconView[] {
    const uses = store.uses();
    return store
      .list()
      .map((row) => ({
        id: row.id,
        name: row.label,
        width: row.width,
        height: row.height,
        bytes: row.bytes,
        tone: toneOf(row.average),
        version: row.sha256.slice(0, 12),
        uses: (uses.get(reference(row.id)) ?? []).sort(byName),
      }))
      .sort(byName);
  }

  async function inspect(files: readonly IconFile[]) {
    const items = await readBatch(files);
    const rows = store.list();
    return items.map((item, index) => candidate(item, rows, items.slice(0, index)));
  }

  /** The new icons of a confirmed selection, and the cards that receive one. */
  function plan(items: BatchItem[], choices: readonly IconChoice[]) {
    const rows = store.list();
    const added: { id: string; name: string; icon: ProcessedIcon }[] = [];
    const assigned: { serviceId: number; id: string }[] = [];
    for (const choice of choices) {
      const item = items.find((current) => current.key === choice.key);
      const name = parseIconName(choice.name);
      if (!item || !('icon' in item) || !name)
        return { ok: false, reason: 'invalid-data' } as const;
      // The same content is kept once; choosing it again reuses the icon that has it.
      let id =
        rows.find((row) => row.sha256 === item.icon.sha256)?.id ??
        added.find((other) => other.icon.sha256 === item.icon.sha256)?.id;
      if (!id) {
        const clash = [...rows.map((row) => row.label), ...added.map((other) => other.name)];
        if (clash.some((other) => sameIconName(other, name)))
          return { ok: false, reason: 'icon-name' } as const;
        id = randomBytes(16).toString('hex');
        added.push({ id, name, icon: item.icon });
      }
      if (choice.assignTo !== undefined) {
        if (!store.serviceExists(choice.assignTo))
          return { ok: false, reason: 'not-found' } as const;
        assigned.push({ serviceId: choice.assignTo, id });
      }
    }
    if (rows.length + added.length > ICON_LIBRARY_MAX)
      return { ok: false, reason: 'icon-limit' } as const;
    return { ok: true, added, assigned } as const;
  }

  async function add(files: readonly IconFile[], choices: readonly IconChoice[]): Promise<Result> {
    const items = await readBatch(files);
    const planned = plan(items, choices);
    if (!planned.ok) return planned;
    const written: Awaited<ReturnType<IconStore['stageFile']>>[] = [];
    try {
      // Files first: a failure leaves no row pointing at a missing picture.
      for (const { id, icon } of planned.added)
        // oxlint-disable-next-line eslint/no-await-in-loop -- stop at the first failed write
        written.push(await store.stageFile(id, icon.data));
      await Promise.all(written.map((file) => file.commit()));
      inTransaction(() => {
        for (const { id, name, icon } of planned.added) store.insert(id, name, icon);
        for (const { serviceId, id } of planned.assigned) store.assign(serviceId, reference(id));
        if (planned.assigned.length > 0) bumpConfigVersion(sqlite);
      });
    } catch (error) {
      await Promise.all(written.map((file) => file.discard()));
      await Promise.all(planned.added.map(({ id }) => store.remove(id)));
      throw error;
    }
    return { ok: true };
  }

  /** Renames an icon, or replaces its picture everywhere it is shown. */
  async function update(id: string, changes: { name?: string; file?: IconFile }): Promise<Result> {
    if (!store.get(id)) return { ok: false, reason: 'not-found' };
    const name = changes.name === undefined ? undefined : parseIconName(changes.name);
    if (name === null) return { ok: false, reason: 'invalid-data' };
    let icon: ProcessedIcon | undefined;
    if (changes.file) {
      const items = await readBatch([changes.file]);
      const [item] = items;
      if (!item || items.length !== 1) return { ok: false, reason: 'invalid-data' };
      if ('reason' in item) return { ok: false, reason: 'icon-rejected', rejection: item.reason };
      icon = item.icon;
    }
    if (name !== undefined && taken(name, id)) return { ok: false, reason: 'icon-name' };
    const file = icon && (await store.stageFile(id, icon.data));
    try {
      await file?.commit();
    } catch (error) {
      await file?.discard();
      throw error;
    }
    store.update(id, { name, icon });
    return { ok: true };
  }

  /** `replacement` is what the cards that showed it show instead; `''` is their initial. */
  async function remove(id: string, replacement?: string): Promise<Result> {
    if (!store.get(id)) return { ok: false, reason: 'not-found' };
    if (replacement !== undefined) {
      if (normalizeIcon(replacement) !== replacement) return { ok: false, reason: 'invalid-data' };
      const other = uploadedIconId(replacement);
      if (other !== null && (other === id || !store.get(other)))
        return { ok: false, reason: 'invalid-data' };
    }
    const uses = store.uses().get(reference(id)) ?? [];
    if (uses.length > 0 && replacement === undefined)
      return { ok: false, reason: 'icon-in-use', uses };
    inTransaction(() => {
      if (uses.length > 0) {
        store.reassign(reference(id), replacement ?? '');
        bumpConfigVersion(sqlite);
      }
      store.delete(id);
    });
    await store.remove(id);
    return { ok: true };
  }

  return { view, inspect, add, update, remove };
}

export type IconLibrary = ReturnType<typeof createIconLibrary>;
