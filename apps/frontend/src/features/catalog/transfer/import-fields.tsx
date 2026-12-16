import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FileField } from '@homora/ui/file-field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { SOURCES, type Source } from './transfer-model';
import { FROM_FILE } from './use-config-transfer';

/** Where the configuration comes from: the program it was exported from, and the file. */
export { ImportStepper } from './import-stepper';
export function ImportSourceFields({
  source,
  file,
  busy,
  onSource,
  onFile,
  onClearFile,
}: {
  source: Source;
  file: File | null;
  busy: boolean;
  onSource: (source: Source) => void;
  onFile: (file: File) => void;
  onClearFile: () => void;
}) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="import-source">{t('transfer.source')}</FieldLabel>
        <FormSelect
          id="import-source"
          aria-label={t('transfer.source')}
          value={source}
          disabled={busy}
          onChange={(event) => onSource(event.target.value as Source)}
        >
          {SOURCES.map((item) => (
            <FormSelectOption key={item} value={item}>
              {t(`transfer.source.${item}` as const)}
            </FormSelectOption>
          ))}
        </FormSelect>
        {source !== 'homora' && (
          <FieldDescription>{t(`transfer.sourceHint.${source}` as const)}</FieldDescription>
        )}
      </Field>
      <Field>
        <FieldLabel htmlFor="import-file">{t('transfer.file')}</FieldLabel>
        <FileField
          chooseLabel={t('common.chooseFile')}
          removeLabel={(name) => t('common.removeFile', { name })}
          id="import-file"
          accept=".yaml,.yml,.json"
          disabled={busy}
          value={file ? { name: file.name, size: file.size } : null}
          onSelect={onFile}
          onClear={onClearFile}
        />
      </Field>
    </>
  );
}

/** Which page the imported cards go to: the ones in the file, or one of the existing pages. */
export function ImportPageTarget({
  pages,
  target,
  busy,
  onTarget,
}: {
  pages: { id: number; name: string }[];
  target: string;
  busy: boolean;
  onTarget: (target: string) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor="import-page">{t('pages.importTarget')}</FieldLabel>
      <FormSelect
        id="import-page"
        aria-label={t('pages.importTarget')}
        value={target}
        disabled={busy}
        onChange={(event) => onTarget(event.target.value)}
      >
        <FormSelectOption value={FROM_FILE}>{t('pages.importTargetFile')}</FormSelectOption>
        {pages.map((page) => (
          <FormSelectOption key={page.id} value={String(page.id)}>
            {page.name}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

/** Whether cards marked private in the file stay private. */
export function ImportKeepPrivate({
  keep,
  onChange,
}: {
  keep: boolean;
  onChange: (keep: boolean) => void;
}) {
  return (
    <Field orientation="horizontal" className="items-start">
      <Checkbox
        id="import-keep-private"
        checked={keep}
        onCheckedChange={(checked) => onChange(checked === true)}
      />
      <div className="flex flex-col gap-1">
        <FieldLabel htmlFor="import-keep-private">{t('transfer.keepPrivate')}</FieldLabel>
        <FieldDescription>{t('transfer.keepPrivateHint')}</FieldDescription>
      </div>
    </Field>
  );
}
