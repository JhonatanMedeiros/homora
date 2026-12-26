/** Choosing equipment of the inventory to place on the floor as an access point. */
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { HOUSE_LIMITS } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { devicesPath } from '../devices/index';
import type { Equipment } from './plan-canvas';

export function PlacePoint({
  full,
  drawn,
  candidates,
  onPlace,
}: {
  full: boolean;
  /** Whether there is a room to stand it in. */
  drawn: boolean;
  candidates: readonly Equipment[];
  onPlace: (assetUid: string) => void;
}) {
  const id = useId();
  const [chosen, setChosen] = useState('');
  if (full)
    return (
      <p className="text-sm text-muted-foreground">
        {t('house.point.limit', { count: HOUSE_LIMITS.accessPoints })}
      </p>
    );
  if (candidates.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        {t('house.point.noneLeft')}{' '}
        <Link to={devicesPath} className="underline underline-offset-4">
          {t('house.point.register')}
        </Link>
      </p>
    );
  const value = candidates.some((item) => item.uid === chosen) ? chosen : '';
  return (
    <div className="flex flex-col gap-2">
      <Field>
        <FieldLabel htmlFor={id}>{t('house.point.choose')}</FieldLabel>
        <FormSelect id={id} value={value} onChange={(event) => setChosen(event.target.value)}>
          <FormSelectOption value="">{t('house.point.chooseNone')}</FormSelectOption>
          {candidates.map((item) => (
            <FormSelectOption key={item.uid} value={item.uid}>
              {item.name}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        disabled={!value || !drawn}
        onClick={() => {
          onPlace(value);
          setChosen('');
        }}
      >
        {t('house.point.place')}
      </Button>
    </div>
  );
}
