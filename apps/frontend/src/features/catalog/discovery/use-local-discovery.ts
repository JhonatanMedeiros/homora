import { useEffect, useState, useRef } from 'react';
import { useDiscoveryReview } from './use-discovery-review';
import { discovery } from '@homora/contracts';
import { t } from '@/i18n';
import { api, apiErrorText } from '@/lib/api-client';
import { localDiscoverySuggestions, type LocalDiscoveryState } from './local-discovery-model';

/** Local Docker scan state, selection, and reviewable card import actions. */
export function useLocalDiscovery(onImported: () => void | Promise<void>) {
  const [state, setState] = useState<LocalDiscoveryState>({ status: 'loading' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(true);
  const [reload, setReload] = useState(0);

  const requestedReload = useRef(reload);
  useEffect(() => {
    const generation = reload;
    requestedReload.current = generation;
    const controller = new AbortController();
    const isCurrent = () =>
      !controller.signal.aborted && Object.is(requestedReload.current, generation);
    async function scan() {
      try {
        const body = await api.request(discovery.local, { signal: controller.signal });
        if (!isCurrent()) return;
        if (body.enabled) {
          setState({ status: 'ready', found: body });
          setSelected(new Set());
        } else setState({ status: 'disabled' });
      } catch (error) {
        if (isCurrent())
          setState({ status: 'error', message: apiErrorText(error, t('discovery.failed')) });
      } finally {
        if (isCurrent()) setBusy(false);
      }
    }
    void scan();
    return () => controller.abort();
  }, [reload]);

  function rescan() {
    setBusy(true);
    setReload((value) => value + 1);
  }

  const review = useDiscoveryReview({
    send: (body, signal) => api.request(discovery.importLocal, { body, signal }),
    sendKey: 'local',
    onDone: async () => {
      await onImported();
      setReload((value) => value + 1);
    },
  });

  const items = localDiscoverySuggestions(state);
  function startReview() {
    review.open(
      items.flatMap((item) =>
        item.id && selected.has(item.id)
          ? [{ ...item, id: item.id, container: item.container }]
          : [],
      ),
    );
  }
  const newCount = items.filter((item) => item.isNew).length;

  return {
    state,
    selected,
    setSelected,
    busy,
    rescan,
    review,
    startReview,
    items,
    newCount,
  };
}
