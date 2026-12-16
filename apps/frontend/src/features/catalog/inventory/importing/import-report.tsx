import { Badge } from '@homora/ui/badge';
import { Link } from 'react-router';
import type { ImportRow, InventoryImportPreview } from '@homora/contracts';
import { t } from '@/i18n/index';
import { fieldName } from './import-file';
import { assetPath } from '../paths';
import { TOUCH_LINK } from '../link-class';

function Outcome({ result }: { result: InventoryImportPreview['rows'][number] }) {
  if (result.status === 'invalid')
    return (
      <span className="text-sm">
        {t('inventory.import.fix', {
          fields: result.invalid.map((field) => fieldName(field)).join(', '),
        })}
      </span>
    );
  if (result.status !== 'duplicate') return null;
  return result.duplicateOf ? (
    <Link className={`text-sm underline ${TOUCH_LINK}`} to={assetPath(result.duplicateOf.uid)}>
      {t('inventory.import.matches', { name: result.duplicateOf.name })}
    </Link>
  ) : (
    <span className="text-sm">{t('inventory.import.repeated')}</span>
  );
}

/** What each row of the file would do. */
export function ImportReport({
  rows,
  results,
}: {
  rows: readonly ImportRow[];
  results: InventoryImportPreview['rows'];
}) {
  return (
    <ul aria-label={t('inventory.import.report')} className="flex flex-col divide-y">
      {results.map((result, index) => (
        // oxlint-disable-next-line react/no-array-index-key -- rows have no identity but their line
        <li key={index} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <span className="text-sm text-muted-foreground">
            {t('inventory.import.row', { number: index + 2 })}
          </span>
          <span className="min-w-0 font-medium break-words">{rows[index]?.name}</span>
          <Badge variant={result.status === 'invalid' ? 'destructive' : 'outline'}>
            {t(`inventory.import.status.${result.status}`)}
          </Badge>
          <Outcome result={result} />
        </li>
      ))}
    </ul>
  );
}
