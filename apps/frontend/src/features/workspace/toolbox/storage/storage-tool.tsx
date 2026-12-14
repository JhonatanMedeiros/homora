import type { Service } from '@homora/shared';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { getLocale, t } from '@/i18n';
import { ToolCopyButton } from '../tool-actions';
import { ToolColumns, ToolOutput, ToolTextField } from '../tool-fields';
import { ToolScreen } from '../tool-screen';
import { useToolDraft } from '../use-tool-draft';
import { explainStorage, storageUnitIds, type StorageError, type StorageFacts } from './storage';

const EXAMPLE = { quantity: '4', unit: 'TB' };

const failure = (error: StorageError) => {
  if (error === 'empty') return t('tools.storage.error.empty');
  if (error === 'ambiguous') return t('tools.storage.error.ambiguous');
  if (error === 'negative') return t('tools.storage.error.negative');
  if (error === 'large') return t('tools.storage.error.large');
  if (error === 'unit') return t('tools.storage.error.unit');
  return t('tools.storage.error.invalid');
};

function resultText(facts: StorageFacts): string {
  const lines = [
    `${t('tools.storage.exact')}: ${facts.exactText}`,
    ...facts.equivalents.map((item) => `${item.exact ? '=' : '≈'} ${item.text} ${item.unit}`),
  ];
  if (facts.fractional) lines.splice(1, 0, t('tools.storage.fractional'));
  return lines.join('\n');
}

function groupedBytes(digits: string): string {
  return new Intl.NumberFormat(getLocale()).format(BigInt(digits));
}

/** Local storage conversion. Display rounding never replaces the exact byte count. */
export default function StorageTool({ services }: { services: readonly Service[] }) {
  void services;
  const draft = useToolDraft('storage', EXAMPLE);
  const quantity = draft.fields.quantity ?? '';
  const unit = draft.fields.unit ?? '';
  const explained = explainStorage(quantity, unit, getLocale());
  return (
    <ToolScreen
      title={t('tools.storage.title')}
      description={t('tools.storage.description')}
      example={<p>{t('tools.storage.example')}</p>}
      onClear={() => draft.clear()}
      actions={
        explained.ok ? (
          <ToolCopyButton text={resultText(explained.facts)} key={draft.revision} />
        ) : null
      }
    >
      <p className="text-sm text-muted-foreground">{t('tools.storage.bases')}</p>
      <p className="text-sm text-muted-foreground">{t('tools.storage.limits')}</p>
      <ToolColumns
        input={
          <div className="flex flex-col gap-4">
            <ToolTextField
              id="storage-quantity"
              label={t('tools.storage.quantity')}
              value={quantity}
              error={
                explained.ok || explained.error === 'unit' ? undefined : failure(explained.error)
              }
              onChange={(value) => draft.update({ quantity: value })}
            />
            <Field data-invalid={!explained.ok && explained.error === 'unit' ? true : undefined}>
              <FieldLabel htmlFor="storage-unit">{t('tools.storage.unit')}</FieldLabel>
              <FormSelect
                id="storage-unit"
                value={unit}
                aria-label={t('tools.storage.unit')}
                onChange={(event) => draft.update({ unit: event.target.value })}
              >
                {storageUnitIds.map((id) => (
                  <FormSelectOption key={id} value={id}>
                    {id}
                  </FormSelectOption>
                ))}
              </FormSelect>
            </Field>
          </div>
        }
        output={
          <ToolOutput label={t('tools.output')} live>
            {explained.ok ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm text-muted-foreground">{t('tools.storage.exact')}</h3>
                  <p className="font-mono text-sm break-all">
                    {explained.facts.exactDigits
                      ? groupedBytes(explained.facts.exactDigits)
                      : explained.facts.exactText}
                  </p>
                  {explained.facts.exactDigits ? (
                    <p className="font-mono text-sm break-all">
                      {t('tools.storage.exactDigits')}: {explained.facts.exactDigits}
                    </p>
                  ) : null}
                </div>
                {explained.facts.fractional ? <p>{t('tools.storage.fractional')}</p> : null}
                <p className="text-sm text-muted-foreground">{t('tools.storage.rounding')}</p>
                <h3 className="text-sm text-muted-foreground">{t('tools.storage.equivalents')}</h3>
                <ul className="flex flex-col gap-1">
                  {explained.facts.equivalents.map((item) => (
                    <li key={item.unit} className="font-mono text-sm">
                      {`${item.exact ? '=' : '≈'} ${item.text} ${item.unit}`}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p>{failure(explained.error)}</p>
            )}
          </ToolOutput>
        }
      />
    </ToolScreen>
  );
}
