/** The estimate over one floor, drawn and as a table. Each floor stands alone. */
import { useDeferredValue, useMemo } from 'react';
import type { HouseContext, HouseFloor } from '@homora/contracts';
import { estimateFloor, type HouseBand } from '@homora/shared';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { qualityOf } from '../dashboard/index';
import { planBounds } from './plan-bounds';
import { PlanCanvas, type Equipment } from './plan-canvas';
import { SignalHeat, SignalLegend } from './signal-heat';
import { SignalTable } from './signal-table';

export function SignalView({
  floor,
  band,
  equipment,
  measured,
}: {
  floor: HouseFloor;
  band: HouseBand;
  equipment: ReadonlyMap<string, Equipment>;
  measured: HouseContext['measured'];
}) {
  const counted = floor.accessPoints.filter(
    (point) => equipment.get(point.assetUid)?.unavailable === null,
  );
  // A poll answers with the same plan, and the estimate is only worked out when an input changes.
  const inputs = JSON.stringify([floor.rooms, floor.walls, counted, band]);
  const deferred = useDeferredValue(inputs);
  const estimates = useMemo(() => {
    const [rooms, walls, points, held] = JSON.parse(deferred) as [
      HouseFloor['rooms'],
      HouseFloor['walls'],
      HouseFloor['accessPoints'],
      HouseBand,
    ];
    return estimateFloor(rooms, walls, points, held);
  }, [deferred]);
  const byRoom = useMemo(() => new Map(estimates.map((item) => [item.id, item])), [estimates]);
  const left = floor.accessPoints.filter((point) => !counted.includes(point));
  const bounds = planBounds(floor, 0.5, { width: 8, height: 5 });
  if (floor.rooms.length === 0) return <EmptyNote>{t('house.emptyFloor')}</EmptyNote>;
  const detail = (id: string) => {
    const estimate = byRoom.get(id);
    if (!estimate) return t('house.signal.none');
    const average = Math.round(estimate.average);
    return `${t('house.signal.dbm', { dbm: average })} · ${t(`netwifi.${qualityOf(average)}`)}`;
  };
  return (
    <div className="flex min-w-0 flex-col gap-4" aria-busy={inputs !== deferred}>
      <p className="m-0 text-sm text-muted-foreground">
        {t('house.signal.estimate')} {t('house.signal.floors')}
      </p>
      {floor.accessPoints.length === 0 ? (
        <p role="status" className="m-0 text-sm">
          {t('house.signal.noPoint')}
        </p>
      ) : counted.length === 0 ? (
        <p role="status" className="m-0 text-sm">
          {t('house.signal.noneCounts')}
        </p>
      ) : null}
      {left.length > 0 ? (
        <p role="status" className="m-0 text-sm">
          {t('house.signal.notCounted', {
            names: left
              .map((point) => {
                const record = equipment.get(point.assetUid);
                return t('house.signal.name', {
                  name: record?.name ?? t('house.point.deleted'),
                  reason: t(`house.reason.${record?.unavailable ?? 'deleted'}`),
                });
              })
              .join(', '),
          })}
        </p>
      ) : null}
      <PlanCanvas
        floor={floor}
        bounds={bounds}
        equipment={equipment}
        detail={(room) => detail(room.id)}
        under={<SignalHeat floor={floor} estimates={estimates} bounds={bounds} />}
      />
      {counted.length > 0 ? <SignalLegend /> : null}
      <SignalTable floor={floor} estimates={byRoom} measured={measured} />
    </div>
  );
}
