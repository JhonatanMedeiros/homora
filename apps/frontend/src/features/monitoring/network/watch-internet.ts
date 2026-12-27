/** Marks an address outside the home as a connectivity reference, reusing its ping when there is one. */
import { networkGuideRoutes, probes, widgetSources } from '@homora/contracts';
import { apiErrorText, api } from '@/lib/api-client';
import { fetchApi, useApiMutation } from '@/lib/server-state';
import { t } from '@/i18n';

async function watch(host: string) {
  const address = `http://${host}`;
  const known = (await fetchApi(probes.list)).filter((probe) => !probe.agent);
  const probe = known.find(
    (item) => item.checkType === 'ping' && item.address.replace(/\/$/u, '') === address,
  );
  if (!probe)
    return api.request(probes.create, {
      body: {
        name: t('netguide.internet.probeName', { host }),
        address,
        checkType: 'ping',
        connectivityReference: true,
      },
    });
  return api.request(probes.update, {
    params: { id: probe.id },
    body: {
      name: probe.name,
      address: probe.address,
      checkType: probe.checkType,
      checkInterval: probe.checkInterval,
      expectedStatus: probe.expectedStatus,
      checkMatch: probe.checkMatch,
      allowPrivate: probe.allowPrivate,
      connectivityReference: true,
    },
  });
}

export const useWatchInternet = () =>
  useApiMutation(
    (host: string) =>
      watch(host).catch((error: unknown) => {
        throw new Error(apiErrorText(error, t('probes.saveFailed')));
      }),
    { invalidates: [probes.list, widgetSources.monitoring.connectivity, networkGuideRoutes.read] },
  );
