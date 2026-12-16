import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldLabel } from '@homora/ui/field';
import { useId, useState } from 'react';
import {
  inventoryImportRoutes,
  type ImportRow,
  type InventoryImportPreview,
} from '@homora/contracts';
import { FormError } from '@/components/form-error';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { ImportReport } from './import-report';
import { useInventoryAction } from '../use-inventory';

/** The preview and the confirmation; nothing is written before the button below it. */
export function ImportReview({
  rows,
  preview,
  onDone,
}: {
  rows: ImportRow[];
  preview: InventoryImportPreview;
  onDone: (result: { created: number; skipped: number }) => void;
}) {
  const id = useId();
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const count = (status: string) => preview.rows.filter((row) => row.status === status).length;
  const invalid = count('invalid');
  const duplicates = count('duplicate');
  const creating = count('create') + (includeDuplicates ? duplicates : 0);
  const apply = useInventoryAction(
    () =>
      api.request(inventoryImportRoutes.apply, {
        body: { rows, fingerprint: preview.fingerprint, includeDuplicates },
      }),
    { onSuccess: onDone },
  );
  return (
    <div className="flex flex-col gap-3">
      <p role="status">
        {t('inventory.import.summary', { create: creating, duplicates, invalid })}
      </p>
      {duplicates > 0 ? (
        <Field orientation="horizontal">
          <Checkbox
            id={id}
            checked={includeDuplicates}
            onCheckedChange={(checked) => setIncludeDuplicates(checked === true)}
          />
          <FieldLabel htmlFor={id}>{t('inventory.import.includeDuplicates')}</FieldLabel>
        </Field>
      ) : null}
      {invalid > 0 ? <FormError>{t('inventory.import.blocked')}</FormError> : null}
      {apply.error ? <FormError>{apply.error.message}</FormError> : null}
      <Button
        type="button"
        className="self-start"
        disabled={invalid > 0 || creating === 0 || apply.isPending}
        onClick={() => apply.mutate(null)}
      >
        {t('inventory.import.confirm', { count: creating })}
      </Button>
      <ImportReport rows={rows} results={preview.rows} />
    </div>
  );
}
