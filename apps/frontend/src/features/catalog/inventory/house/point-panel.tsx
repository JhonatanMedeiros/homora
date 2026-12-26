/** The access points of a floor: placing one, moving it by numbers and taking it off. */
import { Link } from 'react-router';
import type { HouseFloor } from '@homora/contracts';
import { HOUSE_LIMITS } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { assetPath } from '../paths';
import { Section } from '../section';
import { MeasureField } from './measure-field';
import { PickList } from './pick-list';
import { PlacePoint } from './place-point';
import type { Equipment } from './plan-canvas';

type Props = {
  floor: HouseFloor;
  equipment: ReadonlyMap<string, Equipment>;
  candidates: readonly Equipment[];
  selected: string | undefined;
  onSelect: (assetUid: string) => void;
  onPlace: (assetUid: string) => void;
  onMove: (assetUid: string, x: number, y: number) => void;
  onRemove: (assetUid: string) => void;
};

export function PointPanel(props: Props) {
  const { floor, equipment, selected, onSelect, onMove, onRemove } = props;
  const nameOf = (uid: string) => equipment.get(uid)?.name ?? t('house.point.deleted');
  const point = floor.accessPoints.find((item) => item.assetUid === selected);
  const step = HOUSE_LIMITS.accessPointStep;
  return (
    <Section title={t('house.point.title')}>
      {floor.accessPoints.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('house.point.empty')}</p>
      ) : (
        <PickList
          label={t('house.point.title')}
          selected={selected}
          onPick={onSelect}
          items={floor.accessPoints.map((item) => {
            const record = equipment.get(item.assetUid);
            const reason = record ? record.unavailable : 'deleted';
            return {
              id: item.assetUid,
              name: nameOf(item.assetUid),
              note: reason ? t(`house.reason.${reason}`) : null,
            };
          })}
        />
      )}
      {point ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            {(['x', 'y'] as const).map((key) => (
              <MeasureField
                key={`${point.assetUid}-${key}`}
                label={t(key === 'x' ? 'house.room.x' : 'house.room.y')}
                value={point[key]}
                step={step}
                onChange={(value) =>
                  onMove(
                    point.assetUid,
                    key === 'x' ? value : point.x,
                    key === 'y' ? value : point.y,
                  )
                }
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {equipment.has(point.assetUid) ? (
              <Button asChild variant="outline" size="sm">
                <Link to={assetPath(point.assetUid)}>{t('house.point.open')}</Link>
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRemove(point.assetUid)}
            >
              {t('house.point.remove')}
            </Button>
          </div>
        </>
      ) : null}
      <PlacePoint
        full={floor.accessPoints.length >= HOUSE_LIMITS.accessPoints}
        drawn={floor.rooms.length > 0}
        candidates={props.candidates}
        onPlace={props.onPlace}
      />
    </Section>
  );
}
