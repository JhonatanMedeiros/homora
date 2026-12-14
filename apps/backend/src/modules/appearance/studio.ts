import type { DatabaseSync } from 'node:sqlite';
import {
  appearanceOf,
  applyOperations,
  referencedAssets,
  stateProblems,
  type AppearanceChanges,
  type AppearanceIssue,
  type AppearanceOperation,
  type AppearanceState,
  type AppearanceStudio,
  type OperationRefusal,
} from '@homora/shared';
import type { AppearanceStore } from './appearance.js';
import type { AssetStore } from './asset-store.js';
import type { BackgroundStore } from './background-image.js';

type StudioDependencies = {
  sqlite: DatabaseSync;
  appearance: AppearanceStore;
  assets?: AssetStore;
  /** The single background file earlier releases wrote; the own look may still use it. */
  background?: BackgroundStore;
};

export type StudioRefusal =
  | { ok: false; reason: 'stale' | 'asset' | OperationRefusal }
  | { ok: false; reason: 'contrast'; issues: AppearanceIssue[] };

/** The stylesheet each new theme of a save starts with: imported, or copied from another theme. */
function newStylesheets(operations: AppearanceOperation[], stored: AppearanceStore['themes']) {
  const stylesheets = new Map<string, string>();
  for (const operation of operations)
    if (operation.type === 'create-theme')
      stylesheets.set(
        operation.id,
        operation.css ??
          (operation.cssFrom === undefined
            ? ''
            : (stylesheets.get(operation.cssFrom) ?? stored.css(operation.cssFrom) ?? '')),
      );
  return stylesheets;
}

function writeThemes(
  appearance: AppearanceStore,
  before: AppearanceState,
  after: AppearanceState,
  stylesheets: Map<string, string>,
) {
  const kept = new Set(after.themes.map((theme) => theme.id));
  const known = new Map(before.themes.map((theme) => [theme.id, theme]));
  for (const { id } of before.themes) if (!kept.has(id)) appearance.themes.remove(id);
  for (const theme of after.themes) {
    const previous = known.get(theme.id);
    if (!previous) appearance.themes.insert(theme, stylesheets.get(theme.id) ?? '');
    else if (previous !== theme) appearance.themes.update(theme);
  }
}

function writePages(appearance: AppearanceStore, before: AppearanceState, after: AppearanceState) {
  const kept = new Set(after.pages.map((page) => page.pageId));
  const known = new Map(before.pages.map((page) => [page.pageId, page]));
  for (const { pageId } of before.pages)
    if (!kept.has(pageId)) appearance.pages.write({ pageId, themeId: null, overrides: {} });
  for (const page of after.pages) if (known.get(page.pageId) !== page) appearance.pages.write(page);
}

/** The saved appearance as the Theme Studio edits it, and the one way to change several parts. */
export function createStudio({ sqlite, appearance, assets, background }: StudioDependencies) {
  const view = (): AppearanceStudio => {
    const state = appearance.state();
    return {
      revision: appearance.revision(),
      state,
      assets: referencedAssets(state).flatMap((id) => appearance.lookup(id) ?? []),
      themesWithCss: appearance.themes.idsWithCss(),
    };
  };

  /** A theme about to refer to the old background file gets a copy of it in the library. */
  async function adopt(operations: AppearanceOperation[]) {
    const image = appearance.get().image;
    if (!image || !assets || !background) return;
    const id = image.name.slice(0, -'.webp'.length);
    const wanted = operations.some((operation) => {
      if (operation.type === 'set-page') return operation.overrides.wallpaper?.asset === id;
      return (
        (operation.type === 'create-theme' || operation.type === 'update-theme') &&
        operation.settings.wallpaper?.asset === id
      );
    });
    if (!wanted || assets.row(id)) return;
    const facts = appearance.lookup(id);
    const data = await background.read();
    if (facts && data) await assets.adopt(facts, data);
  }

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

  return {
    view,
    async apply(changes: AppearanceChanges): Promise<{ ok: true } | StudioRefusal> {
      await adopt(changes.operations);
      // Nothing below awaits before the write, so two saves cannot interleave.
      if (changes.revision !== appearance.revision()) return { ok: false, reason: 'stale' };
      const unknownPage = changes.operations.some(
        (operation) =>
          operation.type === 'set-page' && !appearance.pages.pageExists(operation.pageId),
      );
      if (unknownPage) return { ok: false, reason: 'page-missing' };
      const before = appearance.state();
      const after = applyOperations(before, changes.operations);
      if (typeof after === 'string') return { ok: false, reason: after };
      const used = referencedAssets(after);
      if (used.some((id) => !appearance.lookup(id))) return { ok: false, reason: 'asset' };
      const issues = stateProblems(before, after, appearance.lookup);
      if (issues.length > 0) return { ok: false, reason: 'contrast', issues };
      const previous = appearance.get();
      const own = appearanceOf(after.own, appearance.lookup);
      const stylesheets = newStylesheets(changes.operations, appearance.themes);
      inTransaction(() => {
        const { activeThemeId } = after;
        appearance.save(after.own === before.own ? { activeThemeId } : { own, activeThemeId });
        writeThemes(appearance, before, after, stylesheets);
        writePages(appearance, before, after);
        assets?.keep(used);
      });
      // Only the own look ever used that file; themes refer to their library copy.
      if (previous.image && previous.image.name !== appearance.get().image?.name)
        await background?.remove();
      return { ok: true };
    },
  };
}

export type Studio = ReturnType<typeof createStudio>;
