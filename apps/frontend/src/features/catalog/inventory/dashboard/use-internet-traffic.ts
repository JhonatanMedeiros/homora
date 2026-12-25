import { networkTrafficRoutes, type TrafficDevice, type TrafficSource } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

/** OpenWrt interfaces are named freely: only `wan` and its numbered or backup siblings are one. */
const WAN = /^wan(?:b|[_-]?\d+)?$/iu;

export const isWan = (device: TrafficDevice) => device.names.some((name) => WAN.test(name));

const reading = (source: TrafficSource) => source.recording && source.failure === null;

/**
 * The interface to lead with: a WAN one that has history, else any that has. A source that is being
 * read comes before one that stopped.
 */
function chosen(sources: readonly TrafficSource[]) {
  const recorded = sources
    .filter((source) => source.devices.length > 0)
    .sort((a, b) => Number(reading(b)) - Number(reading(a)));
  const source =
    recorded.find((item) => item.devices.some((device) => isWan(device))) ?? recorded[0];
  if (!source) return null;
  return { source, device: source.devices.find((item) => isWan(item)) ?? source.devices[0]! };
}

/**
 * `none` is an installation with nothing to draw, which the overview answers with references and
 * speed tests instead. `failed` is not knowing whether there is something to draw.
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
    none: sources !== undefined && !found,
    failed: query.isError && !sources,
    retry: () => void query.refetch(),
  };
}
