/** The same graph in words, which is also how a large one is read. */
import { useMemo, useState } from 'react';
import type { Topology, TopologyLink, TopologyNode } from '@homora/contracts';
import { formatShortDateTime, t } from '@/i18n';
import { Pager } from '../pager';
import { EraseLink } from './link-actions';
import { NodeEntry } from './node-entry';
import { nodesById } from './topology-text';

const PAGE = 25;

function index(data: Topology) {
  const nodes = nodesById(data);
  const from = new Map<string, TopologyLink[]>();
  const into = new Map<string, Map<string, TopologyNode>>();
  for (const link of data.links) {
    from.set(link.from, [...(from.get(link.from) ?? []), link]);
    const held = into.get(link.to) ?? new Map<string, TopologyNode>();
    into.set(link.to, held.set(link.from, nodes.get(link.from)!));
  }
  const entries = new Map<string, TopologyLink[]>();
  for (const link of data.links)
    if (link.kind === 'internet') entries.set(link.to, [...(entries.get(link.to) ?? []), link]);
  const joined = data.nodes.filter((node) => from.has(node.id) || into.has(node.id));
  const alone = data.nodes.filter((node) => !from.has(node.id) && !into.has(node.id));
  return { nodes, from, into, entries, joined, alone };
}

function Group({
  title,
  items,
  graph,
}: {
  title: string;
  items: readonly TopologyNode[];
  graph: ReturnType<typeof index>;
}) {
  const [page, setPage] = useState(1);
  if (items.length === 0) return null;
  // A search or a change can leave fewer pages than the one being read.
  const current = Math.min(page, Math.ceil(items.length / PAGE));
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-base">{`${title} (${items.length})`}</h3>
      <ul className="flex flex-col gap-2">
        {items.slice((current - 1) * PAGE, current * PAGE).map((node) => (
          <NodeEntry
            key={node.id}
            node={node}
            links={graph.from.get(node.id) ?? []}
            entries={graph.entries.get(node.id)}
            incoming={[...(graph.into.get(node.id)?.values() ?? [])]}
            nodes={graph.nodes}
          />
        ))}
      </ul>
      <Pager page={current} pageSize={PAGE} total={items.length} onPage={setPage} />
    </section>
  );
}

export function TopologyList({ data }: { data: Topology }) {
  const graph = useMemo(() => index(data), [data]);
  return (
    <div className="flex flex-col gap-4">
      <Group title={t('topo.joined')} items={graph.joined} graph={graph} />
      <Group title={t('topo.alone')} items={graph.alone} graph={graph} />
    </div>
  );
}

function endedKey(kind: Topology['ended'][number]['kind']) {
  if (kind === 'access-point') return 'topo.endedAccessPoint';
  return kind === 'internet' ? 'topo.endedInternet' : 'topo.endedEntry';
}

export function EndedLinks({ ended }: { ended: Topology['ended'] }) {
  if (ended.length === 0) return null;
  return (
    <details className="rounded-xl border bg-card p-3">
      <summary className="cursor-pointer font-medium pointer-coarse:py-3">
        {`${t('topo.ended')} (${ended.length})`}
      </summary>
      <p className="py-2 text-sm text-muted-foreground">{t('topo.endedHint')}</p>
      <ul className="flex flex-col gap-2">
        {ended.map((link) => (
          <li key={link.linkId} className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 text-sm break-words">
              {t(endedKey(link.kind), {
                from: link.fromName,
                to: link.toName,
                since: formatShortDateTime(link.since),
                until: formatShortDateTime(link.until),
              })}
              {link.label ? ` (${link.label})` : ''}
            </p>
            <EraseLink linkId={link.linkId} from={link.fromName} to={link.toName} />
          </li>
        ))}
      </ul>
    </details>
  );
}
