import { Spinner } from '@homora/ui/spinner';
import { PasswordInput } from '@/components/password-input';
import type { FormEvent } from 'react';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import {
  extraFields,
  labels,
  secretField,
  urlField,
  type ConnectionFormState,
  type ManifestField,
} from './connection-model';
import { t, tOr } from '@/i18n/index';
import { ConnectionAdvancedFields } from './connection-advanced-fields';
import { NodePicker } from '../node-picker';

/**
 * An on/off connection field. Help stays available to keyboard and screen-reader users.
 * The optional warning is in the accessibility description only while the field is on,
 * and a status region announces it when it appears.
 */
export function ConnectionBooleanField({
  type,
  field,
  checked,
  onCheckedChange,
}: {
  type: string;
  field: ManifestField;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = `connection-field-${field.key}`;
  const helpId = `${id}-help`;
  const warningId = `${id}-warning`;
  const help = field.help ? tOr(`integration.${type}.${field.key}.help`, field.help) : undefined;
  const warning = field.warning
    ? tOr(field.warningKey ?? `integration.${type}.${field.key}.warning`, field.warning)
    : undefined;
  const describedBy = [help ? helpId : undefined, checked && warning ? warningId : undefined]
    .filter((value) => value !== undefined)
    .join(' ');
  return (
    <Field orientation="horizontal" className="items-start sm:col-span-2">
      <Checkbox
        id={id}
        checked={checked}
        aria-describedby={describedBy || undefined}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <div className="flex flex-col gap-1">
        <FieldLabel htmlFor={id}>{tOr(field.labelKey, field.label)}</FieldLabel>
        {help && <FieldDescription id={helpId}>{help}</FieldDescription>}
        {checked && warning && (
          <p id={warningId} role="status" className="text-sm text-warning">
            {warning}
          </p>
        )}
      </div>
    </Field>
  );
}

type Props = {
  form: ConnectionFormState;
  editing: boolean;
  /** Id of the saved connection being edited; choice lists need it. */
  connectionId?: number | null;
  hasCa: boolean;
  /** Focus the credentials field first, for a connection whose credentials were rejected. */
  focusSecret?: boolean;
  busy: boolean;
  saveTesting: boolean;
  onChange: (form: ConnectionFormState) => void;
  onUpdate: (update: (current: ConnectionFormState) => ConnectionFormState) => void;
  onCaError: (message: string) => void;
  onSubmit: (event: FormEvent) => void;
  onSaveAndTest: () => void;
  onCancel: () => void;
};

export function ConnectionForm({
  form,
  editing,
  connectionId,
  hasCa,
  focusSecret = false,
  busy,
  saveTesting,
  onChange,
  onUpdate,
  onCaError,
  onSubmit,
  onSaveAndTest,
  onCancel,
}: Props) {
  const set = (patch: Partial<ConnectionFormState>) => onChange({ ...form, ...patch });
  const secret = secretField(form.type);
  // Help text from the definition; a message `integration.<type>.<field>.help` translates it.
  const help = (field: { key: string; help?: string } | undefined) =>
    field?.help ? tOr(`integration.${form.type}.${field.key}.help`, field.help) : undefined;
  const urlHelp = help(urlField(form.type));
  const secretHelp = help(secret);
  const validationNote = tOr(`integration.${form.type}.validationNote`, '');
  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col gap-4">
      {/* Only the fields scroll; the title above and the buttons below stay in view. */}
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
        <FieldGroup>
          {validationNote && <p className="text-sm text-muted-foreground">{validationNote}</p>}
          <Field>
            <FieldLabel htmlFor="connection-name">{t('connections.name')}</FieldLabel>
            <Input
              id="connection-name"
              required
              maxLength={80}
              value={form.name}
              onChange={(event) => set({ name: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="connection-url">{t('connections.url')}</FieldLabel>
            <Input
              id="connection-url"
              type="url"
              required
              value={form.url}
              placeholder={t('connections.urlPlaceholder')}
              onChange={(event) => set({ url: event.target.value })}
            />
            {urlHelp && <FieldDescription>{urlHelp}</FieldDescription>}
          </Field>
          {extraFields(form.type).length > 0 && (
            <div className="flex flex-col gap-1 border-t pt-4">
              <h3 className="text-sm font-semibold">{t('connections.serviceSettings')}</h3>
              <p className="text-sm text-muted-foreground">
                {t('connections.serviceSettingsHint', { name: labels[form.type] })}
              </p>
            </div>
          )}
          <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 [&>*:only-child]:sm:col-span-2">
            {extraFields(form.type).map((field) => {
              if (field.kind === 'boolean')
                return (
                  <ConnectionBooleanField
                    key={field.key}
                    type={form.type}
                    field={field}
                    checked={form.flags[field.key] === true}
                    onCheckedChange={(checked) =>
                      set({ flags: { ...form.flags, [field.key]: checked } })
                    }
                  />
                );
              if (field.picker && (connectionId === null || connectionId === undefined))
                return null;
              return (
                <Field key={field.key}>
                  <FieldLabel htmlFor={`connection-field-${field.key}`}>
                    {tOr(field.labelKey, field.label)}
                  </FieldLabel>
                  {field.picker && connectionId !== null && connectionId !== undefined ? (
                    <NodePicker
                      id={`connection-field-${field.key}`}
                      connectionId={connectionId}
                      value={form.values[field.key] ?? ''}
                      onChange={(value) => set({ values: { ...form.values, [field.key]: value } })}
                    />
                  ) : (
                    <Input
                      id={`connection-field-${field.key}`}
                      required={field.required && !(editing && field.kind === 'token-id')}
                      maxLength={field.maxLength}
                      autoComplete={field.identity ? 'username' : undefined}
                      value={form.values[field.key] ?? ''}
                      placeholder={
                        field.placeholderKey || field.placeholder
                          ? tOr(field.placeholderKey, field.placeholder ?? '')
                          : undefined
                      }
                      onChange={(event) =>
                        set({ values: { ...form.values, [field.key]: event.target.value } })
                      }
                    />
                  )}
                  {editing && field.kind === 'token-id' && (
                    <FieldDescription>{t('connections.keepSecret')}</FieldDescription>
                  )}
                  {help(field) && <FieldDescription>{help(field)}</FieldDescription>}
                </Field>
              );
            })}
          </div>
          {secret && (
            <Field>
              <FieldLabel htmlFor="connection-secret">
                {tOr(secret.labelKey, secret.label)}
              </FieldLabel>
              <PasswordInput
                id="connection-secret"
                required={!editing}
                autoFocus={focusSecret}
                maxLength={secret.maxLength}
                autoComplete="new-password"
                value={form.secret}
                onChange={(event) => set({ secret: event.target.value })}
              />
              {secretHelp && <FieldDescription>{secretHelp}</FieldDescription>}
              {editing && <FieldDescription>{t('connections.keepSecret')}</FieldDescription>}
            </Field>
          )}
          <ConnectionAdvancedFields
            form={form}
            editing={editing}
            hasCa={hasCa}
            busy={busy}
            onChange={set}
            onUpdate={onUpdate}
            onCaError={onCaError}
          />
          <Field orientation="horizontal" className="items-start">
            <Checkbox
              id="connection-private"
              checked={form.allowPrivate}
              onCheckedChange={(checked) => set({ allowPrivate: checked === true })}
            />
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor="connection-private">{t('connections.allowPrivate')}</FieldLabel>
              <FieldDescription>{t('connections.allowPrivateHint')}</FieldDescription>
            </div>
          </Field>
        </FieldGroup>
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t pt-4">
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && !saveTesting && <Spinner data-icon="inline-start" />}
          {t('connections.save')}
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onSaveAndTest}>
          {saveTesting && <Spinner data-icon="inline-start" />}
          {t('connections.saveAndTest')}
        </Button>
      </div>
    </form>
  );
}
