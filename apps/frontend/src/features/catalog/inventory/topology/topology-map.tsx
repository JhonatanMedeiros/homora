/** The map: the trees, what hangs from nothing, and the detail of the chosen node. */
import { useMemo, useState } from 'react';
import type { Topology } from '@homora/contracts';
import {
  internetStateText,
  useInternetStatus,
  type InternetStatus,
} from '@/features/monitoring/network/index';
import { t } from '@/i18n';
import { MapFrame } from './map-frame';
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
  const [selected, setSelected] = useState<string | null>(null);
  const { status, isError } = useInternetStatus();
  // A refresh or a search can leave the chosen node out of the answer.
  const chosen = data.nodes.find((node) => node.id === selected) ?? null;
  const select = (id: string) => setSelected((held) => (held === id ? null : id));
  const physical = data.view === 'physical';
  const read = (physical && (status ?? (isError ? UNREAD : null))) || null;
  const apart = entered ? null : read;
  return (
    <MapFrame data={data} forest={forest} searching={searching}>
      {({ open, closed, toggleGroup, focusNode }) => {
        const items = visibleItems(forest, open, searching, undefined, closed);
        if (!items)
          return (
            <>
              <p role="status" className="text-sm">
                {t('topo.tooLarge', { count: data.nodes.length })}
              </p>
              <TopologyList data={data} />
            </>
          );
        const close = () => {
          setSelected(null);
          focusNode(selected!);
        };
        return (
          <>
            <TopologyDrawing
              view={data.view}
              items={items}
              extra={forest.extra}
              internet={apart}
              internetState={read ? internetStateText(read.state) : ''}
              selected={selected}
              hot={pathTo(items, selected)}
              onSelect={select}
              onToggle={toggleGroup}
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
          </>
        );
      }}
    </MapFrame>
  );
}
