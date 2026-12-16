import { useCallback, useState } from 'react';
import type { HostLink } from '@homora/shared';
import type { CardSuggestion } from '@/features/topology/suggestions/host-suggestion-model';
import { hostSuggestions, services } from '@homora/contracts';
import { api } from '@/lib/api-client';

export type {
  CardSuggestion,
  SuggestionCandidate,
  SuggestionEvidence,
} from '@/features/topology/suggestions/host-suggestion-model';

export type { GuestType } from '@homora/integrations';

/** Loads suggested hosts on demand only: building them reads guest configurations from external systems. */
export function useHostSuggestions() {
  const [items, setItems] = useState<CardSuggestion[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [partial, setPartial] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const body = await api.request(hostSuggestions.list);
      setItems(body.suggestions);
      setPartial(body.unavailableConnections.length > 0);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  const link = useCallback((serviceId: number, host: HostLink | null) => {
    return api.request(services.setHost, { params: { id: serviceId }, body: { host } }).then(
      () => true,
      () => false,
    );
  }, []);

  const dismiss = useCallback((serviceId: number, host: HostLink, dismissed: boolean) => {
    return api
      .request(hostSuggestions.dismiss, { params: { id: serviceId }, body: { host, dismissed } })
      .then(
        () => true,
        () => false,
      );
  }, []);

  return { items, status, partial, load, link, dismiss };
}
