import { useCallback } from 'react';
import { dependencies as dependencyRoutes } from '@homora/contracts';
import type { Dependency } from '@/features/topology/dependencies';
import { t } from '@/i18n';
import { ApiError, api, apiErrorText } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';

const none: Dependency[] = [];
const reload = () => invalidate(dependencyRoutes.list);

/** Manual dependencies between cards. Writes return an error message, or null on success. */
export function useDependencies() {
  // Dependencies are auxiliary: the page keeps working without them.
  const { data: dependencies = none } = useApiQuery(dependencyRoutes.list);

  const add = useCallback(async (serviceId: number, dependsOnId: number) => {
    try {
      await api.request(dependencyRoutes.add, { params: { id: serviceId }, body: { dependsOnId } });
    } catch (error) {
      return apiErrorText(error, t('dependencies.saveError'));
    }
    await reload();
    return null;
  }, []);
  const remove = useCallback(async (serviceId: number, dependsOnId: number) => {
    try {
      await api.request(dependencyRoutes.remove, {
        params: { id: String(serviceId), other: String(dependsOnId) },
      });
    } catch (error) {
      // Already gone is what the person asked for.
      if (!(error instanceof ApiError && error.status === 404)) return t('dependencies.saveError');
    }
    await reload();
    return null;
  }, []);
  return { dependencies, add, remove, reload };
}
