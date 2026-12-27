/** The estimate painted under the rooms, and what its colors mean. */
import { useId } from 'react';
import type { HouseFloor } from '@homora/contracts';
import { WEAK_SIGNAL_DBM, type RoomEstimate } from '@homora/shared';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { qualityOf } from '../dashboard/index';
import { FAIR_SIGNAL_DBM } from '../wifi/index';
import type { Bounds } from './plan-bounds';

type Quality = ReturnType<typeof qualityOf>;

const FILL: Record<Quality, string> = {
  good: 'fill-success/45',
  fair: 'fill-muted-foreground/30',
  weak: 'fill-warning/55',
};

/** Neighbouring samples of one quality become one rectangle. */
function runs(estimate: RoomEstimate) {
  const found: { row: number; from: number; to: number; quality: Quality }[] = [];
  for (let row = 0; row < estimate.rows; row++)
    for (let column = 0; column < estimate.columns; column++) {
      const quality = qualityOf(Math.round(estimate.values[row * estimate.columns + column]!));
      const last = found.at(-1);
      if (last && last.row === row && last.quality === quality) last.to = column + 1;
      else found.push({ row, from: column, to: column + 1, quality });
    }
  return found;
}

export function SignalHeat({
  floor,
  estimates,
  bounds,
}: {
  floor: HouseFloor;
  estimates: readonly RoomEstimate[];
  bounds: Bounds;
}) {
  const hatch = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${bounds.width} ${bounds.height}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full"
    >
      {/* Weak is hatched, so it does not rest on colour. */}
      <pattern
        id={hatch}
        width={0.3}
        height={0.3}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <line x1={0} y1={0} x2={0} y2={0.3} strokeWidth={0.1} className="stroke-foreground/35" />
      </pattern>
      {estimates.map((estimate) => {
        const room = floor.rooms.find((item) => item.id === estimate.id);
        if (!room) return null;
        const width = room.width / estimate.columns;
        const height = room.height / estimate.rows;
        return runs(estimate).map(({ row, from, to, quality }) => {
          const area = {
            x: room.x + from * width,
            y: room.y + row * height,
            width: (to - from) * width,
            height,
          };
          return (
            <g key={`${estimate.id}-${row}-${from}`} shapeRendering="crispEdges">
              <rect {...area} data-quality={quality} className={FILL[quality]} />
              {quality === 'weak' ? <rect {...area} fill={`url(#${hatch})`} /> : null}
            </g>
          );
        });
      })}
    </svg>
  );
}

export function SignalLegend() {
  const entries = [
    ['good', t('house.signal.good', { dbm: FAIR_SIGNAL_DBM }), 'bg-success/45'],
    [
      'fair',
      t('house.signal.fair', { good: FAIR_SIGNAL_DBM, weak: WEAK_SIGNAL_DBM + 1 }),
      'bg-muted-foreground/30',
    ],
    [
      'weak',
      t('house.signal.weak', { dbm: WEAK_SIGNAL_DBM }),
      'bg-warning/55 bg-[repeating-linear-gradient(45deg,transparent_0_3px,var(--foreground)_3px_4px)]',
    ],
  ] as const;
  return (
    <ul
      aria-label={t('house.signal.legend')}
      className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs"
    >
      {entries.map(([key, label, swatch]) => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('size-3 rounded-xs border', swatch)} />
          {label}
        </li>
      ))}
    </ul>
  );
}
