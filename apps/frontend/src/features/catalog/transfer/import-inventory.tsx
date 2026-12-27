import { Badge } from '@homora/ui/badge';
import { HOUSE_LIMITS, type InventoryImportReport } from '@homora/shared';
import { CheckboxLabel } from '@/components/checkbox-label';
import { t } from '@/i18n';

type Entry = InventoryImportReport['records'][number];

function Record({
  entry,
  copied,
  onCopy,
}: {
  entry: Entry;
  copied: boolean;
  onCopy: (copy: boolean) => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2">
      <span className="min-w-0 break-words">
        {t(`transfer.inventory.type.${entry.type}`)}: {entry.name}
      </span>
      {entry.status === 'existing' ? (
        <CheckboxLabel id={`import-copy-${entry.uid}`} checked={copied} onChange={onCopy}>
          {t('transfer.inventory.copy')}
        </CheckboxLabel>
      ) : (
        <Badge variant="success">{t('transfer.statusNew')}</Badge>
      )}
    </li>
  );
}

/** What the inventory of the file would add, what is already here and what cannot come along. */
export function ImportInventory({
  report,
  copy,
  onCopy,
}: {
  report: InventoryImportReport;
  copy: readonly string[];
  onCopy: (copy: string[]) => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">{t('transfer.inventory.title')}</h3>
      <p className="text-sm text-muted-foreground">{t('transfer.inventory.hint')}</p>
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto rounded-md border p-2 text-sm">
        {report.records.map((entry) => (
          <Record
            key={entry.uid}
            entry={entry}
            copied={copy.includes(entry.uid)}
            onCopy={(checked) =>
              onCopy(checked ? [...copy, entry.uid] : copy.filter((uid) => uid !== entry.uid))
            }
          />
        ))}
      </ul>
      {report.notices.length > 0 && (
        <ul
          aria-label={t('transfer.inventory.notices')}
          className="flex max-h-48 list-disc flex-col gap-1 overflow-y-auto pl-5 text-sm"
        >
          {report.notices.map((entry, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- the same notice can repeat
            <li key={index} className="break-words">
              {t(`transfer.inventory.notice.${entry.code}`, {
                name: entry.name,
                item: entry.item ?? '',
                floors: HOUSE_LIMITS.floors,
              })}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
