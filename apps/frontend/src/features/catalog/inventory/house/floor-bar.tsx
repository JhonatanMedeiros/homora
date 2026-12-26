/** Which floor is shown and, while editing, the floors themselves. */
import { useId } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import type { HouseFloor } from '@homora/contracts';
import { HOUSE_LIMITS, INVENTORY_LIMITS } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import { ConfirmDialog } from '../confirm-dialog';
import { useTypedValue } from './use-typed-value';

export type FloorEditing = {
  add: () => void;
  rename: (uid: string, name: string) => void;
  move: (uid: string, by: number) => void;
  remove: (uid: string) => void;
};

/** A name is taken when the field is left, and an empty one is not taken. */
function FloorName({ floor, onRename }: { floor: HouseFloor; onRename: (name: string) => void }) {
  const id = useId();
  const field = useTypedValue(floor.name, (text) => {
    if (text.trim()) onRename(text.trim());
  });
  return (
    <Field className="w-full sm:w-56">
      <FieldLabel htmlFor={id}>{t('house.floor.name')}</FieldLabel>
      <Input
        id={id}
        value={field.value}
        maxLength={INVENTORY_LIMITS.name}
        onChange={(event) => field.type(event.target.value)}
        onBlur={field.commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') field.commit();
        }}
      />
    </Field>
  );
}

export function FloorBar({
  floors,
  current,
  onShow,
  edit,
}: {
  floors: readonly HouseFloor[];
  current: HouseFloor;
  onShow: (uid: string) => void;
  edit?: FloorEditing;
}) {
  const index = floors.findIndex((floor) => floor.uid === current.uid);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t('house.floors')} className="flex flex-wrap gap-2">
        {floors.map((floor) => (
          <Button
            key={floor.uid}
            type="button"
            size="sm"
            variant={floor.uid === current.uid ? 'secondary' : 'ghost'}
            aria-pressed={floor.uid === current.uid}
            className="max-w-full pointer-coarse:h-11"
            onClick={() => onShow(floor.uid)}
          >
            <span className="truncate">{floor.name}</span>
          </Button>
        ))}
        {edit ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="pointer-coarse:h-11"
            disabled={floors.length >= HOUSE_LIMITS.floors}
            onClick={edit.add}
          >
            <Plus data-icon="inline-start" />
            {t('house.floor.add')}
          </Button>
        ) : null}
      </div>
      {edit ? (
        <div className="flex flex-wrap items-end gap-2">
          <FloorName
            key={current.uid}
            floor={current}
            onRename={(name) => edit.rename(current.uid, name)}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t('house.floor.earlier')}
            title={t('house.floor.earlier')}
            disabled={index <= 0}
            onClick={() => edit.move(current.uid, -1)}
          >
            <ArrowLeft />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t('house.floor.later')}
            title={t('house.floor.later')}
            disabled={index >= floors.length - 1}
            onClick={() => edit.move(current.uid, 1)}
          >
            <ArrowRight />
          </Button>
          <ConfirmDialog
            trigger={t('house.floor.remove')}
            title={t('house.floor.removeTitle', { name: current.name })}
            description={t('house.floor.removeHint')}
            confirm={t('house.floor.remove')}
            destructive
            action={{
              mutate: (done) => {
                edit.remove(current.uid);
                done();
              },
              isPending: false,
              error: null,
              reset: () => {},
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
