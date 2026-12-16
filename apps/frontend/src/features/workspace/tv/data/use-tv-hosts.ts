import { useHostInventory } from '@/features/topology/use-host-inventory';
import { t } from '@/i18n/index';
import { projectHosts, type TvHost } from './hosts';
import type { TvView } from '../profiles/index';
import type { TvProfile } from '../profiles/index';
import type { TvSource } from '../source';

const generic = {
  host: (n: number) => t('tv.generic.host', { n }),
  guest: (n: number) => t('tv.generic.guest', { n }),
};

/** Host inventory is asked for only by a playlist that draws it. */
export function useTvHosts(
  profile: TvProfile,
  view: TvView | null,
  source: TvSource | null,
): TvHost[] {
  const wanted = profile.playlist.some(
    (entry) =>
      entry.enabled &&
      entry.kind === 'screen' &&
      (entry.screen === 'infrastructure' || entry.screen === 'map'),
  );
  const { connections, inventories } = useHostInventory(wanted, []);
  if (!wanted || !view || !source) return [];
  return projectHosts(view, source.services, connections, inventories, profile.privacy, generic);
}
