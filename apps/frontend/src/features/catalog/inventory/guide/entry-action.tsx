import { useId, useState } from 'react';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Spinner } from '@homora/ui/spinner';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n';
import { DeviceDialog } from '../devices/index';
import { useInternetEntry } from './use-internet-entry';
import { ViewLink } from './view-link';

/** Records where the internet enters. The device may not be registered yet, so it can be here. */
export function EntryAction({ done }: { done: boolean }) {
  const id = useId();
  const [uid, setUid] = useState('');
  const { equipment, save } = useInternetEntry();
  if (done) return <ViewLink view="topology" />;
  return (
    <form
      className="flex flex-col items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(uid);
      }}
    >
      {equipment.length > 0 ? (
        <Field className="max-w-sm">
          <FieldLabel htmlFor={id}>{t('netguide.entry.which')}</FieldLabel>
          <FormSelect id={id} value={uid} onChange={(event) => setUid(event.target.value)}>
            <FormSelectOption value="">{t('topo.choose')}</FormSelectOption>
            {equipment.map((item) => (
              <FormSelectOption key={item.uid} value={item.uid}>
                {item.name}
              </FormSelectOption>
            ))}
          </FormSelect>
        </Field>
      ) : (
        <p className="m-0 max-w-prose text-sm">{t('netguide.entry.nothing')}</p>
      )}
      {save.error ? <FormError>{save.error.message}</FormError> : null}
      <div className="flex flex-wrap items-center gap-2">
        {equipment.length > 0 ? (
          <Button
            type="submit"
            className="pointer-coarse:h-11"
            disabled={uid === '' || save.isPending}
          >
            {save.isPending ? <Spinner data-icon="inline-start" /> : null}
            {t('netguide.entry.action')}
          </Button>
        ) : null}
        <DeviceDialog
          trigger={t(
            equipment.length > 0 ? 'netguide.entry.register' : 'netguide.entry.registerFirst',
          )}
          variant={equipment.length > 0 ? 'outline' : 'default'}
          onSaved={setUid}
        />
      </div>
    </form>
  );
}
