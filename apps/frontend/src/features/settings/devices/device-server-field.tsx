import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n/index';

export function DeviceServerField() {
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="device-server">{t('devices.server')}</FieldLabel>
        <Input id="device-server" readOnly value={window.location.origin} className="font-mono" />
        <FieldDescription>{t('devices.serverHint')}</FieldDescription>
      </Field>
    </FieldGroup>
  );
}
