/**
 * What a person changes on the drawing without leaving it: what is collapsed, and the forms opened
 * from a node's menu. It hands the traffic of each link to whatever draws it.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import type { Topology } from '@homora/contracts';
import { t } from '@/i18n';
import { EditDeviceDialog } from '../devices/index';
import { AddPhysicalLinkFrom } from './add-link';
import { ratesByLink } from './link-rate';
import { MapContext, type MapActions } from './map-actions';
import { lowestHubs, type Forest } from './tree';
import { useInternetRate } from './use-internet-rate';

type State = {
  /** Open groups of leaves, and nodes collapsed. */
  open: ReadonlySet<string>;
  closed: ReadonlySet<string>;
  toggleGroup: (id: string) => void;
  /** Gives the keyboard back to a node. */
  focusNode: (id: string) => void;
};

const flipped = (held: ReadonlySet<string>, id: string) => {
  const next = new Set(held);
  if (!next.delete(id)) next.add(id);
  return next;
};

export function MapFrame({
  data,
  forest,
  searching,
  children,
}: {
  data: Topology;
  forest: Forest;
  searching: boolean;
  children: (state: State) => ReactNode;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set<string>());
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set<string>());
  const [dialog, setDialog] = useState<{ form: 'link' | 'edit'; uid: string; node: string } | null>(
    null,
  );
  const internetRate = useInternetRate(data);
  const hubs = useMemo(() => lowestHubs(forest), [forest]);
  const region = useRef<HTMLDivElement>(null);
  const focusNode = (id: string) =>
    region.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)?.focus();
  const linkRates = ratesByLink(data);
  if (internetRate) linkRates.set(internetRate.linkId, internetRate.rate);
  const actions: MapActions = {
    view: data.view,
    linkRates,
    nodeRates: new Map([...linkRates.values()].map((rate) => [rate.node, rate])),
    toggleBranch: searching ? null : (id) => setClosed((held) => flipped(held, id)),
    addLink: (uid, node) => setDialog({ form: 'link', uid, node }),
    edit: (uid, node) => setDialog({ form: 'edit', uid, node }),
  };
  const closeDialog = () => setDialog(null);
  const dialogClosed = (event: Event) => {
    event.preventDefault();
    if (dialog) focusNode(dialog.node);
  };
  const all = (collapsed: ReadonlySet<string>, groups: ReadonlySet<string>) => () => {
    setClosed(collapsed);
    setOpen(groups);
  };
  return (
    <MapContext value={actions}>
      <div ref={region} className="flex min-w-0 flex-col gap-3">
        {!searching && hubs.size > 0 ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="pointer-coarse:h-11"
              onClick={all(new Set(), new Set(data.nodes.map((node) => `group:${node.id}`)))}
            >
              {t('topo.expandAll')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="pointer-coarse:h-11"
              onClick={all(hubs, new Set())}
            >
              {t('topo.collapseAll')}
            </Button>
          </div>
        ) : null}
        {children({
          open,
          closed,
          toggleGroup: (id) => setOpen((held) => flipped(held, id)),
          focusNode,
        })}
        {dialog?.form === 'link' ? (
          <AddPhysicalLinkFrom
            uid={dialog.uid}
            onClose={closeDialog}
            onCloseAutoFocus={dialogClosed}
          />
        ) : null}
        {dialog?.form === 'edit' ? (
          <EditDeviceDialog
            uid={dialog.uid}
            onClose={closeDialog}
            onCloseAutoFocus={dialogClosed}
          />
        ) : null}
      </div>
    </MapContext>
  );
}
