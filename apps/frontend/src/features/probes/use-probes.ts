import { useCallback, useMemo } from 'react';
import type { ProbeInput } from '@homora/shared';
import { probes as probeRoutes, publicStatus, services } from '@homora/contracts';
import { t } from '@/i18n';
import type { ServiceStatus } from '@/lib/services';
import { api, apiErrorText } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';

/** The stored probes; `null` until the first answer. The Home only needs this much. */
export function useProbeList() {
  const { data, isError } = useApiQuery(probeRoutes.list);
  const refresh = useCallback(() => invalidate(probeRoutes.list), []);
  return { probes: data ?? null, failed: isError, refresh };
}

/** Probes screen data: the list, what each one is doing right now, and the writes. */
export function useProbes() {
  const { probes, failed, refresh } = useProbeList();
  // Status is auxiliary: a probe without it simply reads "unknown".
  const status = useApiQuery(services.status, undefined, { refetchInterval: 30_000 });
  const statuses = useMemo<Record<number, ServiceStatus>>(() => status.data ?? {}, [status.data]);

  /** Saves a probe and, when it is new, resolves with it; throws a readable message on failure. */
  async function save(id: number | null, input: ProbeInput, isPublic: boolean): Promise<void> {
    const saved = await (
      id === null
        ? api.request(probeRoutes.create, { body: input })
        : api.request(probeRoutes.update, { params: { id }, body: input })
    ).catch((error: unknown) => {
      throw new Error(apiErrorText(error, t('probes.saveFailed')));
    });
    const current =
      id === null ? false : (probes?.find((probe) => probe.id === id)?.isPublic ?? false);
    if (isPublic !== current)
      await api
        .request(publicStatus.setServicePublic, { params: { id: saved.id }, body: { isPublic } })
        .catch(() => {
          throw new Error(t('probes.saveFailed'));
        });
    await refresh();
  }

  async function remove(id: number): Promise<boolean> {
    try {
      await api.request(probeRoutes.remove, { params: { id } });
      await refresh();
      return true;
    } catch {
      return false;
    }
  }

  return { probes, statuses, failed, save, remove };
}
