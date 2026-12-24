/**
 * The drawing: lines in SVG behind nodes that are ordinary links, so keyboard and touch need
 * nothing of their own and a narrow screen scrolls it. It is decoration over the list, which says
 * every link in words.
 */
import { useMemo } from 'react';
import { Link } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { CircleX, Clock, TriangleAlert } from 'lucide-react';
import type { Topology, TopologyLink, TopologyNode } from '@homora/contracts';
import { t } from '@/i18n';
import { layoutTopology, NODE, type Point } from './topology-layout';
import { nodePath } from './topology-text';

const DASHES = { confirmed: undefined, observed: '7 5', derived: '2 4' } as const;
/** Links whose direction carries the meaning get an arrow head. */
const DIRECTED = new Set<TopologyLink['kind']>(['runs-on', 'depends-on', 'part-of', 'virtual']);
const PAD = 8;

const centre = (point: Point) => ({
  x: point.x + NODE.width / 2,
  y: point.y + NODE.height / 2,
});

/** From the edge of one box to the edge of the other, so an arrow head is not hidden under it. */
function ends(a: Point, b: Point) {
  const from = centre(a);
  const to = centre(b);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const cut = Math.min(
    0.5,
    dx === 0 ? 1 : NODE.width / 2 / Math.abs(dx),
    dy === 0 ? 1 : NODE.height / 2 / Math.abs(dy),
  );
  return { x1: from.x + dx * cut, y1: from.y + dy * cut, x2: to.x - dx * cut, y2: to.y - dy * cut };
}

function Lines({ links, at }: { links: readonly TopologyLink[]; at: ReadonlyMap<string, Point> }) {
  return links.map((link) => {
    const from = at.get(link.from);
    const to = at.get(link.to);
    if (!from || !to) return null;
    const conflicted = link.conflicts.length > 0;
    return (
      <line
        key={link.id}
        {...ends(from, to)}
        className={cn(
          conflicted ? 'stroke-destructive' : 'stroke-muted-foreground',
          link.stale && 'opacity-50',
        )}
        strokeWidth={conflicted ? 2.5 : 1.5}
        strokeDasharray={DASHES[link.confirmation]}
        markerEnd={
          DIRECTED.has(link.kind)
            ? `url(#topology-arrow${conflicted ? '-conflict' : ''})`
            : undefined
        }
      />
    );
  });
}

/** In pixels, not stroke widths: a thicker line must not draw a bigger head. */
function Arrow({ id, className }: { id: string; className: string }) {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX="9"
      refY="5"
      markerWidth="12"
      markerHeight="12"
      markerUnits="userSpaceOnUse"
      orient="auto-start-reverse"
    >
      <path d="M0 0 10 5 0 10Z" className={className} />
    </marker>
  );
}

const STATE_ICONS = { offline: CircleX, stale: Clock };

function NodeBox({ node, at }: { node: TopologyNode; at: Point }) {
  const Icon =
    node.status === 'offline' || node.status === 'stale' ? STATE_ICONS[node.status] : null;
  const second = [
    t(`topo.kind.${node.kind}`),
    node.status ? t(`topo.status.${node.status}`) : (node.detail ?? ''),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Link
      to={nodePath(node)}
      title={node.name}
      className="absolute flex flex-col justify-center rounded-lg border bg-card px-2 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      style={{ left: at.x + PAD, top: at.y + PAD, width: NODE.width, height: NODE.height }}
    >
      <span className="flex items-center gap-1">
        <span className="truncate font-medium">{node.name}</span>
        {node.conflicts.length > 0 ? (
          <TriangleAlert aria-label={t('topo.review')} className="size-3.5 shrink-0" />
        ) : null}
      </span>
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {Icon ? <Icon aria-hidden="true" className="size-3 shrink-0" /> : null}
        <span className="truncate">{second}</span>
      </span>
    </Link>
  );
}

const LEGEND = [
  ['topo.legend.confirmed', undefined, 'stroke-muted-foreground'],
  ['topo.legend.observed', DASHES.observed, 'stroke-muted-foreground'],
  ['topo.legend.derived', DASHES.derived, 'stroke-muted-foreground'],
  ['topo.legend.conflict', undefined, 'stroke-destructive'],
] as const;

function Legend() {
  return (
    <ul aria-label={t('topo.legend')} className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {LEGEND.map(([label, dashes, color]) => (
        <li key={label} className="flex items-center gap-2 text-muted-foreground">
          <svg aria-hidden="true" width="28" height="8">
            <line
              x1="0"
              y1="4"
              x2="28"
              y2="4"
              strokeWidth="2"
              strokeDasharray={dashes}
              className={color}
            />
          </svg>
          {t(label)}
        </li>
      ))}
    </ul>
  );
}

export function TopologyDiagram({ data }: { data: Topology }) {
  const { at, width, height } = useMemo(
    () =>
      layoutTopology(
        data.nodes.map((node) => node.id),
        data.links,
      ),
    [data],
  );
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div
        role="group"
        // The region scrolls, so the keyboard has to be able to reach it.
        tabIndex={0}
        aria-label={t('topo.diagram', { view: t(`topo.view.${data.view}`) })}
        className="max-h-[70vh] max-w-full overflow-auto rounded-lg border bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="relative" style={{ width: width + PAD * 2, height: height + PAD * 2 }}>
          <svg aria-hidden="true" width="100%" height="100%" className="absolute inset-0">
            <defs>
              <Arrow id="topology-arrow" className="fill-muted-foreground" />
              <Arrow id="topology-arrow-conflict" className="fill-destructive" />
            </defs>
            <g transform={`translate(${PAD} ${PAD})`}>
              <Lines links={data.links} at={at} />
            </g>
          </svg>
          {data.nodes.map((node) => (
            <NodeBox key={node.id} node={node} at={at.get(node.id)!} />
          ))}
        </div>
      </div>
      <Legend />
    </div>
  );
}
