import { Plus } from 'lucide-react';
import { DEVICE_NAME_MAX } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel, FieldGroup } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n/index';

/** Names a new device and asks for its token. */
export function DeviceCreateForm({
  name,
  busy,
  onName,
  onSubmit,
}: {
  name: string;
  busy: boolean;
  onName: (name: string) => void;
  onSubmit: () => void;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="device-name">{t('devices.name')}</FieldLabel>
          <Input
            id="device-name"
            required
            maxLength={DEVICE_NAME_MAX}
            placeholder={t('devices.namePlaceholder')}
            value={name}
            onChange={(event) => onName(event.target.value)}
          />
        </Field>
        <Button type="submit" className="w-fit" disabled={busy || !name.trim()}>
          <Plus data-icon="inline-start" />
          {t('devices.create')}
        </Button>
      </FieldGroup>
    </form>
  );
}
