/** The walls two rooms share. A room's own outline already draws the outer ones. */
import { sharedWalls, wallMaterials, type WallMaterial } from '@homora/shared';
import type { HouseFloor } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { percent, type Bounds } from './plan-bounds';

const LINE: Record<WallMaterial, { across: string; down: string }> = {
  masonry: { across: 'h-1 w-full bg-foreground/80', down: 'h-full w-1 bg-foreground/80' },
  concrete: { across: 'h-2.5 w-full bg-foreground', down: 'h-full w-2.5 bg-foreground' },
  open: {
    across: 'h-1.5 w-full border-t-2 border-dashed border-muted-foreground bg-card',
    down: 'h-full w-1.5 border-l-2 border-dashed border-muted-foreground bg-card',
  },
};

const NEXT: Record<WallMaterial, WallMaterial> = {
  masonry: 'concrete',
  concrete: 'open',
  open: 'masonry',
};

export function PlanWalls({
  floor,
  bounds,
  onChange,
}: {
  floor: HouseFloor;
  bounds: Bounds;
  /** Absent where the plan is only shown. */
  onChange?: (a: string, b: string, material: WallMaterial) => void;
}) {
  const materialOf = wallMaterials(floor.walls);
  const name = (id: string) => floor.rooms.find((room) => room.id === id)!.name;
  return sharedWalls(floor.rooms).map(({ a, b, x1, y1, x2, y2 }) => {
    const material = materialOf(a, b);
    const down = x1 === x2;
    const style = down
      ? {
          left: percent(x1, bounds.width),
          top: percent(y1, bounds.height),
          height: percent(y2 - y1, bounds.height),
        }
      : {
          left: percent(x1, bounds.width),
          top: percent(y1, bounds.height),
          width: percent(x2 - x1, bounds.width),
        };
    const line = <span className={LINE[material][down ? 'down' : 'across']} />;
    const place = cn(
      'absolute z-10 flex items-center justify-center',
      down ? 'w-4 -translate-x-1/2' : 'h-4 -translate-y-1/2',
    );
    const key = `${a}|${b}`;
    if (!onChange)
      return (
        <div
          key={key}
          aria-hidden="true"
          className={cn(place, 'pointer-events-none')}
          style={style}
        >
          {line}
        </div>
      );
    return (
      <Button
        key={key}
        type="button"
        variant="ghost"
        size="xs"
        data-wall={key}
        data-a={a}
        data-b={b}
        aria-label={t('house.wall.label', {
          a: name(a),
          b: name(b),
          material: t(`house.wall.${material}`),
        })}
        title={t(`house.wall.${material}`)}
        onClick={() => onChange(a, b, NEXT[material])}
        className={cn(
          place,
          'cursor-pointer gap-0 rounded p-0 transition-none hover:bg-primary/30 focus-visible:z-30 dark:hover:bg-primary/30',
          down ? 'pointer-coarse:w-6' : 'pointer-coarse:h-6',
        )}
        style={style}
      >
        {line}
      </Button>
    );
  });
}
