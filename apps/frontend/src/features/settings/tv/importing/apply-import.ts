import { addProfile, replaceProfile, type TvStore } from '@/features/workspace/tv/store';
import { bindProfile, type Catalog, type TvFile } from '@/features/workspace/tv/profiles/index';
import type { ImportChoices } from './import-preview';

/** Writes what was confirmed. A profile is replaced only when that was chosen for it. */
export function applyImport(
  store: TvStore,
  file: TvFile,
  choices: ImportChoices,
  context: { installationId: string; catalog: Catalog },
): TvStore {
  return file.profiles.reduce((current, source, index) => {
    const action = choices.profiles[index] ?? 'copy';
    if (action === 'skip') return current;
    const profile = bindProfile(file, source, {
      ...context,
      choices: choices.references,
      keepDetails: choices.keepDetails,
    });
    const target =
      action === 'replace' ? current.profiles.find((item) => item.name === source.name) : undefined;
    return target
      ? replaceProfile(current, { ...profile, id: target.id, name: target.name })
      : addProfile(current, profile).store;
  }, store);
}
