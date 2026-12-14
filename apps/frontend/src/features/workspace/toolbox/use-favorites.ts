import { useCallback, useState } from 'react';
import { favoriteScope, readFavorites, writeFavorites } from './favorites';
import { toolbox } from './registry';

const validIds = () => toolbox.map((tool) => tool.id);

/** Favorite tool ids for this account, in this browser. Missing storage keeps the choice in memory. */
export function useFavorites(accountEmail: string | null) {
  const scope = accountEmail ? favoriteScope(accountEmail) : null;
  const stored = scope ? readFavorites(scope, validIds()) : { ids: [], persistent: false };
  const [local, setLocal] = useState(stored);
  const [seen, setSeen] = useState(scope);
  if (scope !== seen) {
    setSeen(scope);
    setLocal(stored);
  }
  const toggle = useCallback(
    (id: string) => {
      setLocal((current) => {
        const ids = current.ids.includes(id)
          ? current.ids.filter((entry) => entry !== id)
          : [...current.ids, id];
        const persistent = scope ? writeFavorites(scope, ids) : false;
        return { ids, persistent };
      });
    },
    [scope],
  );
  return { ids: local.ids, persistent: local.persistent, toggle, hasAccount: scope !== null };
}
