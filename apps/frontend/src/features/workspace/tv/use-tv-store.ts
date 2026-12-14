import { useState } from 'react';
import { account } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { EMPTY_STORE, loadStore, saveStore, storeKey, type Loaded, type TvStore } from './store';

type State = { key: string; loaded: Loaded };

/** Writes the change, and says what is wrong with keeping it. A newer store is never written over. */
function keep({ key, loaded }: State, store: TvStore): Loaded['problem'] {
  if (loaded.problem === 'newer') return 'newer';
  return saveStore(window.localStorage, key, store) ? loaded.problem : 'unavailable';
}

/**
 * The profiles of this installation and account in this browser. Not ready until the server has
 * said which they are, so nothing kept for another one is ever offered.
 */
export function useTvStore() {
  const identity = useApiQuery(account.identity);
  const key = identity.data
    ? storeKey(identity.data.installationId, identity.data.accountId)
    : null;
  const [state, setState] = useState<State | null>(null);
  if (key !== null && state?.key !== key)
    setState({ key, loaded: loadStore(window.localStorage, key) });
  const loaded = state?.key === key ? state.loaded : null;

  const update = (change: (store: TvStore) => TvStore) => {
    setState((now) => {
      if (!now) return now;
      const store = change(now.loaded.store);
      if (store === now.loaded.store) return now;
      return { key: now.key, loaded: { store, problem: keep(now, store) } };
    });
  };

  return {
    ready: loaded !== null,
    failed: identity.isError,
    installationId: identity.data?.installationId ?? null,
    store: loaded?.store ?? EMPTY_STORE,
    problem: loaded?.problem ?? null,
    update,
  };
}
export type TvStoreAccess = ReturnType<typeof useTvStore>;
