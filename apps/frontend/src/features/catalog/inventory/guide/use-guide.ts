import { useEffect } from 'react';
import { toast } from 'sonner';
import { networkGuideRoutes, networkSourceRoutes, type NetworkGuide } from '@homora/contracts';
import { api, explained } from '@/lib/api-client';
import { setApiData, useApiMutation, useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { sourcePollMs } from '../devices/index';

export type GuideStep = NetworkGuide['steps'][number];
export type GuideStepId = GuideStep['id'];

export const isPending = (step: GuideStep) => !step.done && !step.skipped;

/** The guide's state. Steps are also done on other screens, so it is read again on arrival. */
export function useNetworkGuide() {
  const query = useApiQuery(networkGuideRoutes.read, undefined, { refetchInterval: 30_000 });
  const { data, refetch } = query;
  const cached = data !== undefined;
  useEffect(() => {
    if (cached) void refetch();
    // Only what was cached before this screen opened can be old.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { guide: data, settled: cached || query.isError };
}

export const useGuideChange = () =>
  useApiMutation(
    (body: { dismissed?: boolean; skipped?: GuideStepId[] }) =>
      explained(api.request(networkGuideRoutes.save, { body }), t('netguide.saveError')),
    {
      onSuccess: (saved) => void setApiData(networkGuideRoutes.read, undefined, () => saved),
      onError: (error) => void toast.error(error.message),
    },
  );

/** The connections that can list devices, and what they saw that nobody named yet. */
export function useGuideSources() {
  const { data, isError, refetch } = useApiQuery(networkSourceRoutes.list, undefined, {
    refetchInterval: sourcePollMs,
  });
  return {
    known: data !== undefined,
    failed: isError && data === undefined,
    retry: () => void refetch(),
    sources: data?.sources.filter((source) => source.collects) ?? [],
    waiting: data?.unlinked ?? [],
  };
}
export type GuideSources = ReturnType<typeof useGuideSources>;
