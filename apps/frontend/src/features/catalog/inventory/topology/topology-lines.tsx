/**
 * The lines behind the boxes. A link a person added is dashed, one worked out by Homora dotted;
 * traffic is drawn beside a line and never instead of its stroke.
 */
import { use } from 'react';
import { cn } from '@homora/ui/lib/utils';
import type { TopologyLink } from '@homora/contracts';
import { bandWidth, type LinkRate } from './link-rate';
import { MapContext } from './map-actions';
import { NODE, type Item, type Point } from './tree';

/** The same margin the boxes are placed with. */
const PAD = 8;

const dashes = (link: TopologyLink) => {
  if (link.origin === 'manual-link') return '7 5';
  return link.confirmation === 'derived' ? '2 4' : undefined;
};
/** Links whose direction carries the meaning get an arrow head. */
const DIRECTED = new Set<TopologyLink['kind']>(['runs-on', 'depends-on', 'part-of', 'virtual']);

/**
 * The line from one side of a box to the facing side of the other, and the part of it that carries
 * the traffic. It bends near the box on the left and then runs `stub` pixels straight into the one
 * on the right: a parent's lines start together, so a band drawn there would merge with the others.
 */
function route(a: Point, b: Point, height: number, stub: number) {
  const y1 = a.y + height / 2;
  const y2 = b.y + height / 2;
  if (a.x === b.x) {
    const x = a.x + NODE.width;
    const line = `M${x} ${y1}C${x + 36} ${y1} ${x + 36} ${y2} ${x} ${y2}`;
    return { line, band: line };
  }
  const forward = a.x < b.x;
  const start = (forward ? a.x : b.x) + NODE.width;
  const end = forward ? b.x : a.x;
  const [near, far] = forward ? [y1, y2] : [y2, y1];
  const turn = end - stub;
  const middle = (start + turn) / 2;
  // Drawn from `a` to `b` either way, for the arrow head to land on `b`.
  const line = forward
    ? `M${start} ${near}C${middle} ${near} ${middle} ${far} ${turn} ${far}L${end} ${far}`
    : `M${end} ${far}L${turn} ${far}C${middle} ${far} ${middle} ${near} ${start} ${near}`;
  return { line, band: stub ? `M${turn} ${far}L${end} ${far}` : line };
}

/**
 * Received above the line and sent below it, so that the line keeps saying by its stroke who
 * vouches for the link. A zero or a missing reading draws nothing.
 */
function Bands({ path, rate }: { path: string; rate: LinkRate }) {
  const bands = [
    { side: 'down', bps: rate.downloadBps, direction: -1, color: 'stroke-accent-text' },
    { side: 'up', bps: rate.uploadBps ?? 0, direction: 1, color: 'stroke-info' },
  ];
  return bands.map(({ side, bps, direction, color }) => {
    if (bps <= 0) return null;
    const width = bandWidth(bps);
    return (
      <path
        key={side}
        data-band={side}
        d={path}
        fill="none"
        className={cn(color, 'opacity-80')}
        strokeWidth={width}
        transform={`translate(0 ${direction * (width / 2 + 2)})`}
      />
    );
  });
}

function Line({
  link,
  at,
  hot,
  height,
  stub,
}: {
  link: TopologyLink;
  at: ReadonlyMap<string, Point>;
  hot: boolean;
  height: number;
  stub: number;
}) {
  const rate = use(MapContext).linkRates.get(String(link.id));
  const from = at.get(link.from);
  const to = at.get(link.to);
  if (!from || !to) return null;
  const conflicted = link.conflicts.length > 0;
  const path = route(from, to, height, stub);
  return (
    <g>
      {rate ? <Bands path={path.band} rate={rate} /> : null}
      <path
        d={path.line}
        fill="none"
        className={cn(
          conflicted ? 'stroke-destructive' : hot ? 'stroke-primary' : 'stroke-muted-foreground/70',
          link.stale && 'opacity-50',
        )}
        strokeWidth={conflicted || hot ? 2 : 1.5}
        strokeDasharray={dashes(link)}
        markerEnd={
          DIRECTED.has(link.kind)
            ? `url(#topology-arrow${conflicted ? '-conflict' : ''})`
            : undefined
        }
      />
    </g>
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

export function TopologyLines({
  items,
  extra,
  at,
  hot,
  height,
  stub,
}: {
  items: readonly Item[];
  extra: readonly TopologyLink[];
  at: ReadonlyMap<string, Point>;
  hot: ReadonlySet<string>;
  height: number;
  stub: number;
}) {
  const links = [
    ...items.flatMap((item) => (item.kind === 'node' && item.link ? [item.link] : [])),
    ...extra,
  ];
  return (
    <>
      <defs>
        <Arrow id="topology-arrow" className="fill-muted-foreground" />
        <Arrow id="topology-arrow-conflict" className="fill-destructive" />
      </defs>
      <g transform={`translate(${PAD} ${PAD})`}>
        {items.map((item) =>
          item.kind === 'group' && at.has(item.parent) ? (
            <path
              key={item.id}
              d={route(at.get(item.id)!, at.get(item.parent)!, height, stub).line}
              fill="none"
              className="stroke-border"
            />
          ) : null,
        )}
        {links.map((link) => (
          <Line
            key={link.id}
            link={link}
            at={at}
            hot={hot.has(link.id)}
            height={height}
            stub={stub}
          />
        ))}
      </g>
    </>
  );
}
