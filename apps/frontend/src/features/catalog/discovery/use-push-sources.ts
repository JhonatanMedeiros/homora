import { toast } from 'sonner';
import { useCallback, useEffect, useState } from 'react';
import { discovery } from '@homora/contracts';
import { t } from '@/i18n';
import { api, explained } from '@/lib/api-client';
import type { Plan } from '@/features/catalog/transfer/transfer-model';
import type { PushSource, SourceChange } from './push-source-model';
import type { Skipped } from './local-discovery-model';
import type { AddressNote } from './review-model';
import { useDiscoveryReview } from './use-discovery-review';

type Preview = {
  source: { id: string; version: number };
  version: number;
  entries: { id: string; container: string; note?: AddressNote }[];
  skipped?: Skipped[];
  skippedTotal?: number;
  plan: Plan;
};

/** Sources and, for those sharing it, when their container state last arrived. */
async function fetchSources(signal?: AbortSignal): Promise<PushSource[]> {
  const [data, settings] = await Promise.all([
    api.request(discovery.sources, { signal }),
    api.request(discovery.state, { signal }),
  ]);
  const shared = new Map((settings.sources ?? []).map((item) => [item.id, item]));
  return data.sources.map((source) => Object.assign({}, source, { state: shared.get(source.id) }));
}

const call = <T>(request: Promise<T>) => explained(request, t('push.failed'));

/** Loads remote discovery state and coordinates reviewable source/inventory actions. */
export function usePushSources(onImported: () => void | Promise<void>) {
  const [sources, setSources] = useState<PushSource[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [token, setToken] = useState<{ name: string; value: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ source: PushSource; action: SourceChange } | null>(null);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState<PushSource | null>(null);

  const load = useCallback(async () => {
    setSources(await fetchSources());
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchSources(controller.signal)
      .then(setSources)
      .catch(() => {
        if (!controller.signal.aborted) setError(t('push.failed'));
      });
    return () => controller.abort();
  }, []);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await work();
    } catch (failure) {
      const text = failure instanceof Error ? failure.message : t('push.failed');
      setError(text);
      toast.error(text);
    } finally {
      setBusy(false);
    }
  }

  async function change(source: PushSource, actionName: SourceChange) {
    await run(async () => {
      if (actionName === 'rotate') {
        const data = await call(api.request(discovery.rotateSource, { params: { id: source.id } }));
        setToken({ name: source.name, value: data.token });
      } else if (actionName === 'revoke') {
        await call(api.request(discovery.revokeSource, { params: { id: source.id } }));
      } else {
        await call(api.request(discovery.removeSource, { params: { id: source.id } }));
      }
      setConfirm(null);
      setPreview(null);
      await load();
    });
  }

  async function setSharing(source: PushSource, enabled: boolean) {
    await run(async () => {
      await call(
        api.request(discovery.setSourceState, { params: { id: source.id }, body: { enabled } }),
      );
      await load();
    });
  }

  async function review(source: PushSource) {
    await run(async () => {
      setPreview(
        await call(api.request(discovery.sourceSuggestions, { params: { id: source.id } })),
      );
      setSelected(new Set());
    });
  }

  async function createSource() {
    await run(async () => {
      const data = await call(api.request(discovery.createSource, { body: { name } }));
      setToken({ name, value: data.token });
      setName('');
      setAdding(false);
      await load();
    });
  }

  const reviewing = useDiscoveryReview({
    send: (body, signal) =>
      api.request(discovery.importSource, {
        params: { id: preview?.source.id ?? '' },
        // A preview has no evaluation yet; it is checked against the version the suggestions used.
        body: {
          expectedVersion: preview?.version ?? 0,
          ...body,
          inventoryVersion: preview?.source.version ?? 0,
        },
        signal,
      }),
    sendKey: preview ? `${preview.source.id}@${preview.source.version}` : '',
    onDone: async () => {
      setPreview(null);
      setSelected(new Set());
      await onImported();
      await load();
    },
  });

  const previewName = preview
    ? sources.find((source) => source.id === preview.source.id)?.name
    : '';
  const items = preview
    ? preview.plan.services.map((service, index) => {
        const entry = preview.entries[index];
        return {
          id: entry?.id,
          name: service.name,
          group: service.group,
          url: service.url,
          container: entry?.container,
          note: entry?.note,
          isNew: service.status === 'new',
        };
      })
    : [];

  function startReview() {
    reviewing.open(
      items.flatMap((item) => (item.id && selected.has(item.id) ? [{ ...item, id: item.id }] : [])),
    );
  }

  return {
    sources,
    adding,
    setAdding,
    name,
    setName,
    token,
    setToken,
    error,
    busy,
    preview,
    setPreview,
    selected,
    setSelected,
    confirm,
    setConfirm,
    message,
    load,
    run,
    change,
    setSharing,
    review,
    createSource,
    reviewing,
    startReview,
    previewName,
    items,
    checking,
    setChecking,
  };
}
