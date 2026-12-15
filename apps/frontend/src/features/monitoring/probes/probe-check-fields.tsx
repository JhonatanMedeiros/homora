import {
  CHECK_INTERVAL_MAX,
  CHECK_INTERVAL_MIN,
  CHECK_MATCH_MAX,
  isDatabaseCheck,
  type CheckType,
} from '@homora/shared';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldContent, FieldDescription, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Switch } from '@homora/ui/switch';
import { CheckTypePicker } from '@/components/check-type-picker';
import { t } from '@/i18n';
import { addressForCheckType, checkAddressPattern } from '@/lib/check-address';

type Values = {
  address: string;
  checkType: CheckType;
  interval: string;
  expectedStatus: string;
  match: string;
  allowPrivate: boolean;
  connectivityReference: boolean;
};

/** What the check does: its type, address, expected answer, how often, and whether private is fine. */
export function ProbeCheckFields({
  values,
  onChange,
}: {
  values: Values;
  onChange: (patch: Partial<Values>) => void;
}) {
  const {
    address,
    checkType,
    interval,
    expectedStatus,
    match,
    allowPrivate,
    connectivityReference,
  } = values;
  const bodyCheck = checkType === 'keyword' || checkType === 'json';
  const usesStatus = checkType === 'http' || bodyCheck;
  const database = isDatabaseCheck(checkType);
  return (
    <>
      <Field>
        <FieldLabel htmlFor="probe-check">{t('form.checkType')}</FieldLabel>
        <CheckTypePicker
          id="probe-check"
          value={checkType}
          onChange={(next) =>
            onChange({ checkType: next, address: addressForCheckType(next, address) ?? '' })
          }
        />
        <FieldDescription>{t(`check.hint.${checkType}`, { days: 14 })}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="probe-address">{t('probes.field.address')}</FieldLabel>
        <Input
          id="probe-address"
          type="url"
          required
          maxLength={2048}
          pattern={checkAddressPattern(checkType)}
          autoComplete="off"
          value={address}
          onChange={(event) => onChange({ address: event.target.value })}
          placeholder={database ? `${checkType}://db.lan` : 'http://1.1.1.1'}
        />
        <FieldDescription>
          {database
            ? t('check.address.database', { scheme: checkType })
            : t('probes.field.addressHint')}
        </FieldDescription>
      </Field>
      {bodyCheck && (
        <Field>
          <FieldLabel htmlFor="probe-match">
            {t(checkType === 'json' ? 'check.match.json' : 'check.match.keyword')}
          </FieldLabel>
          <Input
            id="probe-match"
            required
            maxLength={CHECK_MATCH_MAX}
            autoComplete="off"
            value={match}
            onChange={(event) => onChange({ match: event.target.value })}
          />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="probe-interval">{t('form.interval')}</FieldLabel>
          <Input
            id="probe-interval"
            type="number"
            inputMode="numeric"
            min={CHECK_INTERVAL_MIN}
            max={CHECK_INTERVAL_MAX}
            value={interval}
            onChange={(event) => onChange({ interval: event.target.value })}
          />
          <FieldDescription>
            {t('form.intervalHint', {
              min: CHECK_INTERVAL_MIN,
              max: CHECK_INTERVAL_MAX,
            })}
          </FieldDescription>
        </Field>
        {usesStatus && (
          <Field>
            <FieldLabel htmlFor="probe-status">{t('form.expectedStatus')}</FieldLabel>
            <Input
              id="probe-status"
              autoComplete="off"
              maxLength={3}
              value={expectedStatus}
              onChange={(event) => onChange({ expectedStatus: event.target.value })}
              placeholder="200"
            />
          </Field>
        )}
      </div>
      <Field orientation="horizontal" className="min-h-11 items-start">
        <Switch
          id="probe-reference"
          className="pointer-coarse:min-h-11 pointer-coarse:min-w-11"
          checked={connectivityReference}
          aria-describedby="probe-reference-hint"
          onCheckedChange={(checked) => onChange({ connectivityReference: checked === true })}
        />
        <FieldContent>
          <FieldLabel htmlFor="probe-reference">{t('probes.field.reference')}</FieldLabel>
          <FieldDescription id="probe-reference-hint">
            {t('probes.field.referenceHint')}
          </FieldDescription>
        </FieldContent>
      </Field>
      <Field orientation="horizontal" className="items-start rounded-lg border p-3">
        <Checkbox
          id="probe-private"
          checked={allowPrivate}
          onCheckedChange={(checked) => onChange({ allowPrivate: checked === true })}
        />
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="probe-private">{t('form.allowPrivate')}</FieldLabel>
          <FieldDescription>{t('form.allowPrivateHint')}</FieldDescription>
        </div>
      </Field>
    </>
  );
}
