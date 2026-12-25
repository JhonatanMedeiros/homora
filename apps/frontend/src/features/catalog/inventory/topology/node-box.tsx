/** One node of the drawing: what it is, how it hangs, and how it is, in words. */
import { Box, Globe, Layers, Network, Radio, Server, TriangleAlert } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { nodeFacts } from './node-facts';
import type { TopologyNode } from '@homora/contracts';
import { ServiceIcon } from '@/components/service-icon';
import { t } from '@/i18n';
import { DeviceGlyph } from '../devices/index';
import type { GroupItem, NodeItem } from './tree';

const BY_KIND = {
  device: Box,
  equipment: Server,
  'access-point': Radio,
  subnet: Network,
  vlan: Layers,
  service: Globe,
  internet: Globe,
};

/** A record nobody said anything about keeps the icon of its kind of node. */
function Fallback({ node: { kind, deviceType, linkType } }: { node: TopologyNode }) {
  if (deviceType || linkType) return <DeviceGlyph type={deviceType} link={linkType ?? 'unknown'} />;
  const Glyph = BY_KIND[kind];
  return <Glyph aria-hidden="true" />;
}

export function NodeIcon({ node }: { node: TopologyNode }) {
  return (
    <span className="grid size-6 shrink-0 place-items-center [&_img]:size-5 [&_svg]:size-4">
      {node.icon ? <ServiceIcon icon={node.icon} name={node.name} /> : <Fallback node={node} />}
    </span>
  );
}

const DOTS = {
  online: 'bg-success',
  offline: 'bg-destructive',
  stale: 'ring-[1.5px] ring-muted-foreground ring-inset',
  unknown: 'ring-[1.5px] ring-muted-foreground ring-inset',
};

/** A box of the tree is a button laid out as a card: two lines, as tall as its place. */
const BOX =
  'h-auto min-h-11 min-w-0 justify-start gap-2 rounded-lg border bg-card px-2 py-0 text-left font-normal hover:border-primary';

export function NodeButton({
  item,
  internetState,
  selected,
  onSelect,
  className,
  style,
}: {
  item: NodeItem;
  /** What the references answer, for the internet node: it has no record to take a state from. */
  internetState?: string;
  selected: boolean;
  onSelect: (id: string) => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { node, link } = item;
  return (
    <Button
      type="button"
      variant="outline"
      data-node={node.id}
      aria-pressed={selected}
      title={node.name}
      onClick={() => onSelect(node.id)}
      className={cn(BOX, selected && 'border-primary bg-primary/10', className)}
      style={style}
    >
      <NodeIcon node={node} />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate font-medium">{node.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {node.kind === 'internet' ? internetState : nodeFacts(item)}
        </span>
      </span>
      {link?.origin === 'manual-link' ? (
        <span className="sr-only">{t('topo.addedByYou')}</span>
      ) : null}
      {node.conflicts.length > 0 ? (
        <TriangleAlert aria-label={t('topo.review')} className="size-3.5 shrink-0" />
      ) : null}
      {node.status ? (
        <>
          <span
            aria-hidden="true"
            className={cn('size-2 shrink-0 rounded-full', DOTS[node.status])}
          />
          <span className="sr-only">{t(`topo.status.${node.status}`)}</span>
        </>
      ) : null}
    </Button>
  );
}

/** What a group holds, so that folding never hides that something is wrong. */
function groupFacts({ members, expanded, omitted }: GroupItem) {
  if (expanded)
    return omitted > 0 ? t('topo.group.omitted', { count: omitted }) : t('topo.group.fold');
  const online = members.filter((node) => node.status === 'online').length;
  const offline = members.filter((node) => node.status === 'offline').length;
  return [
    online > 0 ? t('topo.group.online', { count: online }) : '',
    offline > 0 ? t('topo.group.offline', { count: offline }) : '',
    t('topo.group.show'),
  ]
    .filter(Boolean)
    .join(' · ');
}

export function GroupButton({
  item,
  onToggle,
  className,
  style,
}: {
  item: GroupItem;
  onToggle: (id: string) => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-expanded={item.expanded}
      onClick={() => onToggle(item.id)}
      className={cn(BOX, 'border-dashed', className)}
      style={style}
    >
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate font-medium">
          {t('topo.group', { count: item.members.length })}
        </span>
        <span className="truncate text-xs text-muted-foreground">{groupFacts(item)}</span>
      </span>
    </Button>
  );
}
