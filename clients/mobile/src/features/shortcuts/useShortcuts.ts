import type { DeviceServiceStatus } from '@homora/device-contract';
import { useState } from 'react';
import { homeScreen } from '../../../modules/home-screen';
import type { ShortcutTarget } from '../../data/shortcut-choices';
import { loadShortcuts, saveShortcuts } from '../../data/shortcuts';
import { t } from '../../i18n/i18n';
import { moved } from './plan';
import { publishShortcuts } from './publish';

/** The choice of one pairing, saved and handed to the launcher as it changes. */
export function useShortcuts(pairing: string, services?: readonly DeviceServiceStatus[]) {
  const [chosen, setChosen] = useState(() => loadShortcuts(pairing));

  function change(next: readonly ShortcutTarget[]) {
    saveShortcuts(pairing, next);
    setChosen(next);
    try {
      publishShortcuts(pairing, services);
    } catch (error) {
      console.warn(error);
    }
  }

  const everything: ShortcutTarget[] = [
    'favorites',
    'incidents',
    ...(services?.map(({ id }) => id) ?? []),
  ];

  return {
    chosen,
    available: everything.filter((target) => !chosen.includes(target)),
    capacity: homeScreen?.shortcutCapacity() ?? 0,
    name(target: ShortcutTarget) {
      if (target === 'favorites') return t('filterFavorites');
      if (target === 'incidents') return t('incidentsTab');
      return services?.find(({ id }) => id === target)?.name ?? t('genericService', { id: target });
    },
    add: (target: ShortcutTarget) => change([...chosen, target]),
    remove: (target: ShortcutTarget) => change(chosen.filter((other) => other !== target)),
    move: (index: number, step: -1 | 1) => change(moved(chosen, index, step)),
  };
}
