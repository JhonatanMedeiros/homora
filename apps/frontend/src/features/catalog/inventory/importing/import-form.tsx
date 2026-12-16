import { Button } from '@homora/ui/button';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n/index';
import { guessMapping, type ImportTable } from './import-file';
import { ImportColumns } from './import-mapping';
import { ImportReview } from './import-review';
import { useImportPreview } from './use-import-preview';

/** Columns, then the preview of what they produce; changing a column asks for a new preview. */
export function ImportForm({
  table,
  onDone,
}: {
  table: ImportTable;
  onDone: (result: { created: number; skipped: number }) => void;
}) {
  const [mapping, setMapping] = useState(() => guessMapping(table.headers));
  const preview = useImportPreview(table);
  const incomplete = mapping.name === undefined || mapping.category === undefined;
  return (
    <div className="flex flex-col gap-4">
      <ImportColumns
        headers={table.headers}
        mapping={mapping}
        onChange={(next) => {
          setMapping(next);
          preview.forget();
        }}
      />
      {incomplete ? <FormError>{t('inventory.import.required')}</FormError> : null}
      {preview.error ? <FormError>{preview.error.message}</FormError> : null}
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={incomplete || preview.pending}
        onClick={() => preview.ask(mapping)}
      >
        {t('inventory.import.preview')}
      </Button>
      {preview.seen ? (
        <ImportReview rows={preview.seen.rows} preview={preview.seen.preview} onDone={onDone} />
      ) : null}
    </div>
  );
}
