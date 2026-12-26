/** The selected room: its location, measures and walls. */
import { useId } from 'react';
import type { HouseFloor, HouseRoom, InventoryLocation } from '@homora/contracts';
import {
  HOUSE_LIMITS,
  sharedWalls,
  wallMaterials,
  WALL_MATERIALS,
  type WallMaterial,
} from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { AddLocation } from '../locations/index';
import { MeasureField } from './measure-field';
import { WIDTH_FIELD } from './room-fields';

export type RoomProps = {
  floor: HouseFloor;
  room: HouseRoom | undefined;
  locations: readonly InventoryLocation[];
  onSelect: (id: string) => void;
  onPatch: (id: string, patch: Partial<HouseRoom>) => void;
  onSwap: (id: string) => void;
  onRemove: (id: string) => void;
  onWall: (a: string, b: string, material: WallMaterial) => void;
};

function Walls({ floor, room, onWall }: Pick<RoomProps, 'floor' | 'onWall'> & { room: HouseRoom }) {
  const id = useId();
  const materialOf = wallMaterials(floor.walls);
  return sharedWalls(floor.rooms)
    .filter((wall) => wall.a === room.id || wall.b === room.id)
    .map((wall) => {
      const other = wall.a === room.id ? wall.b : wall.a;
      return (
        <Field key={other}>
          <FieldLabel htmlFor={`${id}-${other}`}>
            {t('house.wall.with', { name: floor.rooms.find((item) => item.id === other)!.name })}
          </FieldLabel>
          <FormSelect
            id={`${id}-${other}`}
            value={materialOf(wall.a, wall.b)}
            onChange={(event) => onWall(wall.a, wall.b, event.target.value as WallMaterial)}
          >
            {WALL_MATERIALS.map((material) => (
              <FormSelectOption key={material} value={material}>
                {t(`house.wall.${material}`)}
              </FormSelectOption>
            ))}
          </FormSelect>
        </Field>
      );
    });
}

export function SelectedRoom(props: RoomProps & { room: HouseRoom }) {
  const { room, locations, onPatch } = props;
  const id = useId();
  const { step } = HOUSE_LIMITS;
  const measures = [
    ['width', 'house.room.width'],
    ['height', 'house.room.height'],
    ['x', 'house.room.x'],
    ['y', 'house.room.y'],
  ] as const;
  return (
    <>
      <Field>
        <FieldLabel htmlFor={id}>{t('house.room.location')}</FieldLabel>
        <FormSelect
          id={id}
          value={room.locationUid ?? ''}
          onChange={(event) => {
            const location = locations.find((item) => item.uid === event.target.value);
            onPatch(room.id, {
              locationUid: location?.uid ?? null,
              ...(location && { name: location.name }),
            });
          }}
        >
          <FormSelectOption value="">{t('house.room.noLocation')}</FormSelectOption>
          {locations.map((location) => (
            <FormSelectOption key={location.uid} value={location.uid}>
              {location.path.join(' › ')}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <div className="flex">
        <AddLocation all={locations} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {measures.map(([key, label]) => (
          <MeasureField
            // A room of its own, so what was half typed for another is not carried over.
            key={`${room.id}-${key}`}
            id={key === 'width' ? WIDTH_FIELD : undefined}
            label={t(label)}
            value={room[key]}
            step={step}
            onChange={(value) => onPatch(room.id, { [key]: value })}
          />
        ))}
      </div>
      <Walls {...props} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => props.onSwap(room.id)}>
          {t('house.room.swap')}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => props.onRemove(room.id)}>
          {t('house.room.remove')}
        </Button>
      </div>
    </>
  );
}
