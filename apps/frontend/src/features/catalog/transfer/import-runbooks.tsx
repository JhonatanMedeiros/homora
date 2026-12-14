import { Badge } from '@homora/ui/badge';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { t } from '@/i18n';
import type { Plan } from './transfer-model';

type Runbooks = NonNullable<Plan['runbooks']>;

/** The runbooks of the file, and the choice to add the conflicting ones as copies. */
export function ImportRunbooks({
  runbooks,
  copy,
  onCopy,
}: {
  runbooks: Runbooks;
  copy: boolean;
  onCopy: (copy: boolean) => void;
}) {
  const seen = new Map<string, number>();
  const status = (book: Runbooks[number]) => {
    if (book.status === 'new') return t('transfer.statusNew');
    if (book.status === 'duplicate') return t('transfer.statusDuplicate');
    return t(copy ? 'transfer.statusCopy' : 'transfer.statusConflict');
  };
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">{t('transfer.runbooksTitle')}</h3>
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto rounded-md border p-2 text-sm">
        {runbooks.map((book) => {
          const count = seen.get(book.title) ?? 0;
          seen.set(book.title, count + 1);
          return (
            <li key={`${book.title}:${count}`} className="flex justify-between gap-2">
              <span className="min-w-0 break-words">{book.title}</span>
              <Badge variant={book.status === 'new' ? 'success' : 'secondary'}>
                {status(book)}
              </Badge>
            </li>
          );
        })}
      </ul>
      {runbooks.some((book) => book.status === 'conflict') && (
        <Field orientation="horizontal" className="items-start">
          <Checkbox
            id="import-copy-runbooks"
            checked={copy}
            onCheckedChange={(checked) => onCopy(checked === true)}
          />
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="import-copy-runbooks">{t('transfer.copyRunbooks')}</FieldLabel>
            <FieldDescription>{t('transfer.copyRunbooksHint')}</FieldDescription>
          </div>
        </Field>
      )}
    </section>
  );
}
