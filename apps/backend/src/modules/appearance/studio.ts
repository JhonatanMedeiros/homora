import type { DatabaseSync } from 'node:sqlite';
import {
  appearanceOf,
  applyOperations,
  planChoices,
  referencedAssets,
  removesUsedWallpaper,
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
  | { ok: false; reason: 'stale' | 'asset' | 'wallpaper-in-use' | OperationRefusal }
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

/** The pictures an operation refers to. */
function picturesOf(operation: AppearanceOperation): string[] {
  switch (operation.type) {
    case 'set-page':
      return operation.overrides.wallpaper ? [operation.overrides.wallpaper.asset] : [];
    case 'create-theme':
    case 'update-theme':
      return operation.settings.wallpaper ? [operation.settings.wallpaper.asset] : [];
    case 'set-wallpaper-plan':
      return operation.plan ? planChoices(operation.plan).map((choice) => choice.asset) : [];
    case 'set-library':
      return operation.entries.map((entry) => entry.id);
    default:
      return [];
  }
}

/** The saved appearance as the Theme Studio edits it, and the one way to change several parts. */
export function createStudio({ sqlite, appearance, assets, background }: StudioDependencies) {
  const view = (): AppearanceStudio => {
    const state = appearance.state();
    const shown = new Set([...referencedAssets(state), ...state.library.map((entry) => entry.id)]);
    return {
      revision: appearance.revision(),
      state,
      assets: [...shown].flatMap((id) => appearance.lookup(id) ?? []),
      themesWithCss: appearance.themes.idsWithCss(),
    };
  };

  /**
   * Copies the background an earlier release wrote into the library when `wanted` says so, so it
   * can be reused after the installation's own look has moved on.
   */
  async function adopt(wanted: (id: string) => boolean) {
    const image = appearance.get().image;
    if (!image || !assets || !background) return;
    const id = image.name.slice(0, -'.webp'.length);
    if (assets.row(id) || !wanted(id)) return;
    const facts = appearance.lookup(id);
    const data = await background.read();
    if (facts && data) {
      await assets.adopt(facts, data);
      assets.keep([id]);
    }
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
    /** The view an editor opens with; the current background is part of the library. */
    async open(): Promise<AppearanceStudio> {
      await adopt(() => true);
      return view();
    },
    async apply(changes: AppearanceChanges): Promise<{ ok: true } | StudioRefusal> {
      const wanted = new Set(changes.operations.flatMap(picturesOf));
      await adopt((id) => wanted.has(id));
      // Nothing below awaits before the write, so two saves cannot interleave.
      if (changes.revision !== appearance.revision()) return { ok: false, reason: 'stale' };
      const unknownPage = changes.operations.some(
        (operation) =>
          (operation.type === 'set-page' || operation.type === 'set-wallpaper-plan') &&
          operation.pageId !== null &&
          !appearance.pages.pageExists(operation.pageId),
      );
      if (unknownPage) return { ok: false, reason: 'page-missing' };
      const before = appearance.state();
      const after = applyOperations(before, changes.operations);
      if (typeof after === 'string') return { ok: false, reason: after };
      if (removesUsedWallpaper(before, after)) return { ok: false, reason: 'wallpaper-in-use' };
      const used = referencedAssets(after);
      const named = [...used, ...after.library.map((entry) => entry.id)];
      if (named.some((id) => !appearance.lookup(id))) return { ok: false, reason: 'asset' };
      const issues = stateProblems(before, after, appearance.lookup);
      if (issues.length > 0) return { ok: false, reason: 'contrast', issues };
      const previous = appearance.get();
      const own = appearanceOf(after.own, appearance.lookup);
      const stylesheets = newStylesheets(changes.operations, appearance.themes);
      let removed: string[] = [];
      inTransaction(() => {
        const { activeThemeId } = after;
        if (after.plan !== before.plan) appearance.savePlan(after.plan);
        appearance.save(after.own === before.own ? { activeThemeId } : { own, activeThemeId });
        writeThemes(appearance, before, after, stylesheets);
        writePages(appearance, before, after);
        assets?.keep(used);
        if (after.library !== before.library)
          removed = assets?.arrange(before.library, after.library) ?? [];
      });
      await assets?.removeFiles(removed);
      // Only the own look ever used that file; themes refer to their library copy.
      if (previous.image && previous.image.name !== appearance.get().image?.name)
        await background?.remove();
      return { ok: true };
    },
  };
}

export type Studio = ReturnType<typeof createStudio>;
