import { FileField } from '@homora/ui/file-field';
import { t } from '@/i18n/index';
import { IMPORT_FILE_LIMIT, readTable, type ImportTable } from './import-file';

export type ChosenFile = { name: string; size: number; table: ImportTable | null };

/** Picks the spreadsheet and reads it; `table` is null when it cannot be read. */
export function ImportFileField({
  file,
  onChange,
}: {
  file: ChosenFile | null;
  onChange: (file: ChosenFile | null) => void;
}) {
  const choose = async (chosen: File) => {
    const table = chosen.size <= IMPORT_FILE_LIMIT ? readTable(await chosen.text()) : null;
    onChange({ name: chosen.name, size: chosen.size, table });
  };
  return (
    <FileField
      id="inventory-import-file"
      accept=".csv,text/csv"
      chooseLabel={t('common.chooseFile')}
      removeLabel={(name) => t('common.removeFile', { name })}
      value={file ? { name: file.name, size: file.size } : null}
      onSelect={(chosen) => void choose(chosen)}
      onClear={() => onChange(null)}
    />
  );
}
