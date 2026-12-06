import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { ServiceIcon } from '@/components/service-icon';
import { IconPicker } from '@/features/catalog/icon-picker';
import { t } from '@/i18n';
import { MANUAL, NEW_GROUP, type Row } from './resource-discovery-model';

/** What a new card made from this resource will have: name, address, group, icon. */
export function ResourceCreateFields({
  row,
  busy,
  groupNames,
  onChange,
}: {
  row: Row;
  busy: boolean;
  groupNames: string[];
  onChange: (uuid: string, patch: Partial<Row>) => void;
}) {
  const uuid = row.resource.uuid;
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`discover-name-${uuid}`}>{t('resources.fieldName')}</FieldLabel>
        <Input
          id={`discover-name-${uuid}`}
          maxLength={80}
          value={row.name}
          disabled={busy}
          onChange={(event) => onChange(uuid, { name: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`discover-url-${uuid}`}>{t('resources.fieldUrl')}</FieldLabel>
        {row.resource.urls.length > 0 && (
          <FormSelect
            id={`discover-url-${uuid}`}
            value={row.urlChoice}
            disabled={busy}
            onChange={(event) => onChange(uuid, { urlChoice: event.target.value })}
          >
            {row.resource.urls.map((url) => (
              <FormSelectOption key={url} value={url}>
                {url}
              </FormSelectOption>
            ))}
            <FormSelectOption value={MANUAL}>{t('resources.urlManual')}</FormSelectOption>
          </FormSelect>
        )}
        {row.urlChoice === MANUAL && (
          <Input
            id={row.resource.urls.length > 0 ? undefined : `discover-url-${uuid}`}
            type="url"
            inputMode="url"
            aria-label={t('resources.urlManualLabel')}
            value={row.manualUrl}
            placeholder="https://app.example"
            disabled={busy}
            onChange={(event) => onChange(uuid, { manualUrl: event.target.value })}
          />
        )}
        {row.resource.urls.length === 0 && (
          <FieldDescription>{t('resources.noAddressHint')}</FieldDescription>
        )}
      </Field>
      <Field>
        <FieldLabel htmlFor={`discover-group-${uuid}`}>{t('resources.group')}</FieldLabel>
        <FormSelect
          id={`discover-group-${uuid}`}
          value={row.group}
          disabled={busy}
          onChange={(event) => onChange(uuid, { group: event.target.value })}
        >
          {groupNames.map((name) => (
            <FormSelectOption key={name} value={name}>
              {name}
            </FormSelectOption>
          ))}
          <FormSelectOption value={NEW_GROUP}>{t('resources.groupNew')}</FormSelectOption>
        </FormSelect>
        {row.group === NEW_GROUP && (
          <Input
            aria-label={t('resources.groupNewLabel')}
            maxLength={40}
            value={row.newGroup}
            disabled={busy}
            onChange={(event) => onChange(uuid, { newGroup: event.target.value })}
          />
        )}
      </Field>
      <Field>
        <FieldLabel htmlFor={`discover-description-${uuid}`}>
          {t('resources.description')}
        </FieldLabel>
        <Input
          id={`discover-description-${uuid}`}
          maxLength={140}
          value={row.description}
          disabled={busy}
          onChange={(event) => onChange(uuid, { description: event.target.value })}
        />
      </Field>
      <Field orientation="horizontal">
        <span aria-hidden="true" className="flex size-9 items-center justify-center">
          <ServiceIcon icon={row.icon} name={row.name || row.resource.name} />
        </span>
        <IconPicker iconOnly value={row.icon} onChange={(icon) => onChange(uuid, { icon })} />
        <FieldLabel>{t('resources.icon')}</FieldLabel>
      </Field>
      <Field orientation="horizontal" className="items-start">
        <Checkbox
          id={`discover-private-${uuid}`}
          checked={row.allowPrivate}
          disabled={busy}
          onCheckedChange={(checked) => onChange(uuid, { allowPrivate: checked === true })}
        />
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor={`discover-private-${uuid}`}>
            {t('resources.allowPrivate')}
          </FieldLabel>
          <FieldDescription>{t('resources.allowPrivateHint')}</FieldDescription>
        </div>
      </Field>
    </>
  );
}
