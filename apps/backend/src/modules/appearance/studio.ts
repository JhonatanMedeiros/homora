import type { DatabaseSync } from 'node:sqlite';
import {
  applyOperations,
  referencedAssets,
  resolveAppearance,
  settingsOf,
  stateProblems,
  type Appearance,
  type AppearanceChanges,
  type AppearanceIssue,
  type AppearanceState,
  type AppearanceStudio,
  type AssetFacts,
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
  | { ok: false; reason: 'stale' | 'asset' }
  | { ok: false; reason: 'contrast'; issues: AppearanceIssue[] };

/** The saved appearance as the Theme Studio edits it, and the one way to change several parts. */
export function createStudio({ sqlite, appearance, assets, background }: StudioDependencies) {
  const lookup = (id: string): AssetFacts | undefined => {
    const stored = assets?.facts(id);
    if (stored) return stored;
    // The background of an older release has no row; its facts are in the look itself.
    const image = appearance.get().image;
    if (image?.name !== `${id}.webp`) return undefined;
    const { average, width, height, bytes, originalBytes } = image;
    return { id, average, width, height, bytes, originalBytes };
  };
  const state = (): AppearanceState => ({ own: settingsOf(appearance.get()) });
  const view = (): AppearanceStudio => {
    const current = state();
    return {
      revision: appearance.revision(),
      state: current,
      assets: referencedAssets(current).flatMap((id) => lookup(id) ?? []),
    };
  };
  /** True when the background in use is the file of an older release. */
  const usesLegacyFile = (look: Appearance) =>
    look.image !== null && !assets?.row(look.image.name.slice(0, -'.webp'.length));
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
    /** Nothing here awaits between reading the revision and writing, so saves cannot interleave. */
    async apply(changes: AppearanceChanges): Promise<{ ok: true } | StudioRefusal> {
      if (changes.revision !== appearance.revision()) return { ok: false, reason: 'stale' };
      const before = state();
      const after = applyOperations(before, changes.operations);
      const used = referencedAssets(after);
      if (used.some((id) => !lookup(id))) return { ok: false, reason: 'asset' };
      const issues = stateProblems(before, after, lookup);
      if (issues.length > 0) return { ok: false, reason: 'contrast', issues };
      const previous = appearance.get();
      const next = resolveAppearance(after, lookup);
      const dropsLegacyFile = usesLegacyFile(previous) && previous.image?.name !== next.image?.name;
      inTransaction(() => {
        appearance.set(next);
        assets?.keep(used);
      });
      if (dropsLegacyFile) await background?.remove();
      return { ok: true };
    },
  };
}

export type Studio = ReturnType<typeof createStudio>;
