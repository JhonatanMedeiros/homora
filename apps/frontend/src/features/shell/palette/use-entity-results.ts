import { useEffect, useState } from 'react';
import {
  Bot,
  BookOpen,
  Boxes,
  HeartPulse,
  Lightbulb,
  Radar,
  Server,
  type LucideIcon,
} from 'lucide-react';
import {
  agents,
  heartbeatRoutes,
  integrations,
  inventoryAssetRoutes,
  knowledge,
  probes,
  runbooks,
} from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import type { MessageKey } from '@/i18n/index';
import { score } from './palette-search';
import { isPlaygroundMode } from '@/lib/runtime-mode';

/** Rows of each kind; the screen behind a result lists the rest. */
const PER_KIND = 5;
const MIN_QUERY = 2;
const DELAY_MS = 200;

type Result = { id: string; title: string; detail: string; path: string };
export type EntityGroup = { heading: MessageKey; icon: LucideIcon; results: Result[] };

function useSettled(value: string) {
  const [settled, setSettled] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

/** Lists without a search of their own are narrowed here, by the same rule the palette ranks with. */
const matching = <T>(items: T[] | undefined, text: string, words: (item: T) => string) =>
  (items ?? []).filter((item) => score(words(item), text) > 0.1);

/** Everything that is not a service, read only once the person types a query. */
export function useEntityResults(query: string, wanted: 'all' | 'inventory' | 'none') {
  // The Playground simulates none of these lists.
  const scope = isPlaygroundMode() ? 'none' : wanted;
  const settled = useSettled(query);
  // Only for what is on the input now: the settled text lags behind it, also after it is cleared.
  const enabled = scope !== 'none' && settled === query && settled.length >= MIN_QUERY;
  const wide = { enabled: enabled && scope === 'all' };
  const assets = useApiQuery(inventoryAssetRoutes.list, { query: { q: settled } }, { enabled });
  const connections = useApiQuery(integrations.connections, undefined, wide);
  const probeList = useApiQuery(probes.list, undefined, wide);
  const heartbeatList = useApiQuery(heartbeatRoutes.list, undefined, wide);
  const agentList = useApiQuery(agents.list, undefined, wide);
  const runbookList = useApiQuery(runbooks.list, { query: { q: settled } }, wide);
  const resolutions = useApiQuery(knowledge.resolutions, { query: { q: settled } }, wide);

  // An answer to what was typed before must not be listed against what is typed now.
  if (!enabled)
    return {
      groups: [] as EntityGroup[],
      searching: scope !== 'none' && query.length >= MIN_QUERY,
    };

  const inWide = scope === 'all';
  const groups: EntityGroup[] = [
    {
      heading: 'nav.inventory',
      icon: Boxes,
      results: (assets.data?.items ?? []).map((asset) => ({
        id: `asset-${asset.uid}`,
        title: asset.name,
        detail: [asset.manufacturer, asset.model].filter(Boolean).join(' '),
        path: `/inventory/assets/${asset.uid}`,
      })),
    },
    {
      heading: 'nav.integrations',
      icon: Server,
      results: matching(
        inWide ? connections.data : undefined,
        settled,
        (item) => `${item.name} ${item.type} ${item.url}`,
      ).map((item) => ({
        id: `connection-${item.id}`,
        title: item.name,
        detail: item.url,
        path: '/manage/integrations',
      })),
    },
    {
      heading: 'nav.probes',
      icon: Radar,
      results: matching(
        inWide ? probeList.data : undefined,
        settled,
        (item) => `${item.name} ${item.address}`,
      ).map((item) => ({
        id: `probe-${item.id}`,
        title: item.name,
        detail: item.address,
        path: '/manage/probes',
      })),
    },
    {
      heading: 'nav.heartbeats',
      icon: HeartPulse,
      results: matching(inWide ? heartbeatList.data : undefined, settled, (item) => item.name).map(
        (item) => ({
          id: `heartbeat-${item.id}`,
          title: item.name,
          detail: '',
          path: '/manage/heartbeats',
        }),
      ),
    },
    {
      heading: 'nav.agents',
      icon: Bot,
      results: matching(inWide ? agentList.data : undefined, settled, (item) => item.name)
        .filter((item) => item.revokedAt === null)
        .map((item) => ({
          id: `agent-${item.id}`,
          title: item.name,
          detail: '',
          path: '/manage/agents',
        })),
    },
    {
      heading: 'palette.runbooks',
      icon: BookOpen,
      results: (inWide ? (runbookList.data?.runbooks ?? []) : []).map((item) => ({
        id: `runbook-${item.id}`,
        title: item.title,
        detail: item.purpose,
        path: `/manage/knowledge/runbooks/${item.id}`,
      })),
    },
    {
      heading: 'palette.resolutions',
      icon: Lightbulb,
      results: (inWide ? (resolutions.data?.resolutions ?? []) : []).map((item) => ({
        id: `resolution-${item.id}`,
        title: item.monitor.name,
        detail: item.solution,
        path: `/manage/knowledge/memory/${item.id}`,
      })),
    },
  ];
  const queries = [
    assets,
    connections,
    probeList,
    heartbeatList,
    agentList,
    runbookList,
    resolutions,
  ];
  return {
    groups: groups
      .filter((group) => group.results.length > 0)
      .map((group) => Object.assign(group, { results: group.results.slice(0, PER_KIND) })),
    searching: queries.some((item) => item.isFetching),
  };
}
