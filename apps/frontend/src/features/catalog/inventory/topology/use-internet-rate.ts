import { networkTrafficRoutes, type Topology } from '@homora/contracts';
import { TRAFFIC_LIMITS } from '@homora/shared';
import { useApiQuery } from '@/lib/server-state';
import { barsOf, isWan, latestOf } from '../traffic/index';
import type { LinkRate } from './link-rate';

/**
 * What the internet link carries, only when there is no doubt about which interface that is: one
 * internet link in the drawing, one WAN interface with history, and a minute recent enough.
 */
export function useInternetRate(data: Topology): { linkId: string; rate: LinkRate } | null {
  const links = data.links.filter((link) => link.kind === 'internet');
  const wanted = data.view === 'physical' && links.length === 1;
  const sources = useApiQuery(networkTrafficRoutes.sources, undefined, {
    enabled: wanted,
    refetchInterval: 30_000,
  });
  const wans = (sources.data?.sources ?? []).flatMap((source) =>
    source.devices.filter((device) => isWan(device)).map((device) => ({ source, device })),
  );
  const only = wanted && wans.length === 1 ? wans[0]! : null;
  const history = useApiQuery(
    networkTrafficRoutes.history,
    {
      query: {
        connectionId: only?.source.connectionId ?? 0,
        device: only?.device.device ?? '',
        period: '1h',
      },
    },
    { enabled: only !== null, refetchInterval: 30_000 },
  );
  if (!only || !history.data) return null;
  const latest = latestOf(barsOf(history.data));
  if (!latest || history.data.to - latest.at > TRAFFIC_LIMITS.maxGapSeconds * 1000) return null;
  return {
    linkId: String(links[0]!.id),
    rate: {
      node: links[0]!.to,
      downloadBps: latest.down!,
      uploadBps: latest.up,
      minutes: 1,
      source: only.source.name,
    },
  };
}
