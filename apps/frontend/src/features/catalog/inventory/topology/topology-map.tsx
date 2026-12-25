/** The map: the trees, what hangs from nothing, and the detail of the chosen node. */
import { useMemo, useRef, useState } from 'react';
import type { Topology } from '@homora/contracts';
import {
  internetStateText,
  useInternetStatus,
  type InternetStatus,
} from '@/features/monitoring/network/index';
import { t } from '@/i18n';
import { TopologyDetail } from './topology-detail';
import { TopologyDrawing } from './topology-drawing';
import { TopologyList } from './topology-list';
import { TopologyLoose } from './topology-loose';
import { buildForest, pathTo, visibleItems } from './tree';

/** Kept on the map when the references cannot be read, which is not the same as having none. */
const UNREAD: InternetStatus = { state: 'unknown', latest: null, answering: 0, measured: 0 };

export function TopologyMap({
  data,
  searching,
  entered,
}: {
  data: Topology;
  searching: boolean;
  /** Whether a person said where the internet enters. */
  entered: boolean;
}) {
  const forest = useMemo(() => buildForest(data), [data]);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set<string>());
  const [selected, setSelected] = useState<string | null>(null);
  const { status, isError } = useInternetStatus();
  const region = useRef<HTMLDivElement>(null);
  const items = visibleItems(forest, open, searching);
  // A refresh or a search can leave the chosen node out of the answer.
  const chosen = data.nodes.find((node) => node.id === selected) ?? null;
  const select = (id: string) => setSelected((held) => (held === id ? null : id));
  const toggle = (id: string) =>
    setOpen((held) => {
      const next = new Set(held);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const close = () => {
    setSelected(null);
    // The keyboard goes back to the node it came from.
    region.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(selected!)}"]`)?.focus();
  };
  if (!items)
    return (
      <>
        <p role="status" className="text-sm">
          {t('topo.tooLarge', { count: data.nodes.length })}
        </p>
        <TopologyList data={data} />
      </>
    );
  const physical = data.view === 'physical';
  const read = (physical && (status ?? (isError ? UNREAD : null))) || null;
  const apart = entered ? null : read;
  return (
    <div ref={region} className="flex min-w-0 flex-col gap-3">
      <TopologyDrawing
        view={data.view}
        items={items}
        extra={forest.extra}
        internet={apart}
        internetState={read ? internetStateText(read.state) : ''}
        selected={selected}
        hot={pathTo(items, selected)}
        onSelect={select}
        onToggle={toggle}
      />
      <p className="text-xs text-muted-foreground">
        {[t('topo.select'), apart ? t('topo.internetApart') : ''].filter(Boolean).join(' ')}
      </p>
      {physical && isError ? (
        <p role="alert" className="text-sm">
          {t('topo.internetUnread')}
        </p>
      ) : null}
      {chosen ? <TopologyDetail data={data} node={chosen} onClose={close} /> : null}
      <TopologyLoose nodes={forest.loose} selected={selected} onSelect={select} />
    </div>
  );
}
