/**
 * The drawing on a wide screen: lines in SVG behind nodes that are ordinary buttons, so keyboard
 * and touch need nothing of their own. It is one reading of the list, which says every link in
 * words. A link a person added is dashed, one worked out by Homora dotted.
 */
import { Link } from 'react-router';
import { Globe } from 'lucide-react';
import { cn } from '@homora/ui/lib/utils';
import type { Topology, TopologyLink } from '@homora/contracts';
import { internetStateText, type InternetStatus } from '@/features/monitoring/network/index';
import { t } from '@/i18n';
import { GroupButton, NodeButton } from './node-box';
import { layout, NODE, type Item, type Point } from './tree';

const dashes = (link: TopologyLink) => {
  if (link.origin === 'manual-link') return '7 5';
  return link.confirmation === 'derived' ? '2 4' : undefined;
};
/** Links whose direction carries the meaning get an arrow head. */
const DIRECTED = new Set<TopologyLink['kind']>(['runs-on', 'depends-on', 'part-of', 'virtual']);
const PAD = 8;

/** From one side of a box to the facing side of the other, bent halfway between them. */
function curve(a: Point, b: Point) {
  const y1 = a.y + NODE.height / 2;
  const y2 = b.y + NODE.height / 2;
  if (a.x === b.x) {
    const x = a.x + NODE.width;
    return `M${x} ${y1}C${x + 36} ${y1} ${x + 36} ${y2} ${x} ${y2}`;
  }
  const x1 = a.x > b.x ? a.x : a.x + NODE.width;
  const x2 = a.x > b.x ? b.x + NODE.width : b.x;
  const middle = (x1 + x2) / 2;
  return `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`;
}

function Line({
  link,
  at,
  hot,
}: {
  link: TopologyLink;
  at: ReadonlyMap<string, Point>;
  hot: boolean;
}) {
  const from = at.get(link.from);
  const to = at.get(link.to);
  if (!from || !to) return null;
  const conflicted = link.conflicts.length > 0;
  return (
    <path
      d={curve(from, to)}
      fill="none"
      className={cn(
        conflicted ? 'stroke-destructive' : hot ? 'stroke-primary' : 'stroke-muted-foreground/70',
        link.stale && 'opacity-50',
      )}
      strokeWidth={conflicted || hot ? 2 : 1.5}
      strokeDasharray={dashes(link)}
      markerEnd={
        DIRECTED.has(link.kind) ? `url(#topology-arrow${conflicted ? '-conflict' : ''})` : undefined
      }
    />
  );
}

/** In pixels, not stroke widths: a thicker line must not draw a bigger head. */
function Arrow({ id, className }: { id: string; className: string }) {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX="9"
      refY="5"
      markerWidth="10"
      markerHeight="10"
      markerUnits="userSpaceOnUse"
      orient="auto-start-reverse"
    >
      <path d="M0 0 10 5 0 10Z" className={className} />
    </marker>
  );
}

const LEGEND = [
  ['topo.legend.reported', undefined, 'stroke-muted-foreground'],
  ['topo.legend.manual', '7 5', 'stroke-muted-foreground'],
  ['topo.legend.derived', '2 4', 'stroke-muted-foreground'],
  ['topo.legend.conflict', undefined, 'stroke-destructive'],
] as const;

export function Legend() {
  return (
    <ul aria-label={t('topo.legend')} className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {LEGEND.map(([label, dash, color]) => (
        <li key={label} className="flex items-center gap-2 text-muted-foreground">
          <svg aria-hidden="true" width="28" height="8">
            <line
              x1="0"
              y1="4"
              x2="28"
              y2="4"
              strokeWidth="2"
              strokeDasharray={dash}
              className={color}
            />
          </svg>
          {t(label)}
        </li>
      ))}
    </ul>
  );
}

/** What the references say, standing apart while nobody has said where the internet enters. */
export function InternetNode({
  status,
  className,
  style,
}: {
  status: InternetStatus;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <Link
      to="/network/internet"
      className={cn(
        'flex min-h-11 items-center gap-2 rounded-lg border border-dashed bg-card px-2 text-sm outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      style={style}
    >
      <Globe aria-hidden="true" className="size-4 shrink-0" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-medium">{t('network.internet')}</span>
        <span className="truncate text-xs text-muted-foreground">
          {internetStateText(status.state)}
        </span>
      </span>
    </Link>
  );
}

type Props = {
  view: Topology['view'];
  items: readonly Item[];
  extra: readonly TopologyLink[];
  internet: InternetStatus | null;
  internetState: string;
  selected: string | null;
  /** Links on the way from the chosen node to the start of its tree. */
  hot: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
};

export function TopologyDiagram({
  view,
  items,
  extra,
  internet,
  internetState,
  selected,
  hot,
  onSelect,
  onToggle,
}: Props) {
  const { at, width, height } = layout(items, internet ? 1 : 0);
  const links = [
    ...items.flatMap((item) => (item.kind === 'node' && item.link ? [item.link] : [])),
    ...extra,
  ];
  const first = items[0] && at.get(items[0].id);
  return (
    <div
      role="group"
      // The region scrolls, so the keyboard has to be able to reach it.
      tabIndex={0}
      aria-label={t('topo.diagram', { view: t(`topo.view.${view}`) })}
      className="max-h-[70vh] max-w-full overflow-auto rounded-xl border bg-card/40 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative" style={{ width: width + PAD * 2, height: height + PAD * 2 }}>
        <svg aria-hidden="true" width="100%" height="100%" className="absolute inset-0">
          <defs>
            <Arrow id="topology-arrow" className="fill-muted-foreground" />
            <Arrow id="topology-arrow-conflict" className="fill-destructive" />
          </defs>
          <g transform={`translate(${PAD} ${PAD})`}>
            {items.map((item) =>
              item.kind === 'group' && at.has(item.parent) ? (
                <path
                  key={item.id}
                  d={curve(at.get(item.id)!, at.get(item.parent)!)}
                  fill="none"
                  className="stroke-border"
                />
              ) : null,
            )}
            {links.map((link) => (
              <Line key={link.id} link={link} at={at} hot={hot.has(link.id)} />
            ))}
          </g>
        </svg>
        {internet && first ? (
          <InternetNode
            status={internet}
            className="absolute"
            style={{ left: PAD, top: first.y + PAD, width: NODE.width, height: NODE.height }}
          />
        ) : null}
        {items.map((item) => {
          const point = at.get(item.id)!;
          const style = {
            left: point.x + PAD,
            top: point.y + PAD,
            width: NODE.width,
            height: NODE.height,
          };
          return item.kind === 'node' ? (
            <NodeButton
              key={item.id}
              item={item}
              internetState={internetState}
              selected={selected === item.node.id}
              onSelect={onSelect}
              className="absolute"
              style={style}
            />
          ) : (
            <GroupButton
              key={item.id}
              item={item}
              onToggle={onToggle}
              className="absolute"
              style={style}
            />
          );
        })}
      </div>
    </div>
  );
}
