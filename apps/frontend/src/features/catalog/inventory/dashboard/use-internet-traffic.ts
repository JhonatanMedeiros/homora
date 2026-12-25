import { networkTrafficRoutes, type TrafficDevice, type TrafficSource } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

export const isWan = (device: TrafficDevice) => device.names.some((name) => name.startsWith('wan'));

/** The interface to lead with: a WAN one that has history, else any that has. */
function chosen(sources: readonly TrafficSource[]) {
  const recorded = sources.filter((source) => source.devices.length > 0);
  const source =
    recorded.find((item) => item.devices.some((device) => isWan(device))) ?? recorded[0];
  if (!source) return null;
  return { source, device: source.devices.find((item) => isWan(item)) ?? source.devices[0]! };
}

/**
 * `none` is an installation with nothing to draw, which the overview answers with references and
 * speed tests instead.
 */
export function useInternetTraffic() {
  const query = useApiQuery(networkTrafficRoutes.sources, undefined, { refetchInterval: 30_000 });
  const sources = query.data?.sources;
  const found = sources ? chosen(sources) : null;
  return {
    found,
    /** A source that could record and does not: the overview says where to turn it on. */
    off: sources?.some((source) => source.collects && !source.recording) === true,
    readAt: query.dataUpdatedAt,
    none: query.isError ? !sources : sources !== undefined && !found,
  };
}
