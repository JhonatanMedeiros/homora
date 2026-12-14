import { Link } from 'react-router';
import type { RunbookSummary } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { newRunbookPath } from './paths';
import { RunbookList } from './runbook-list';

export function NewRunbookButton() {
  return (
    <Button asChild className="self-start">
      <Link to={newRunbookPath}>{t('knowledge.runbook.new')}</Link>
    </Button>
  );
}

export function LibraryResults({
  items,
  filtered,
}: {
  items: RunbookSummary[] | undefined;
  filtered: boolean;
}) {
  if (!items) return null;
  if (items.length > 0) return <RunbookList items={items} />;
  return (
    <EmptyNote>
      {filtered ? t('knowledge.library.noMatch') : t('knowledge.library.empty')}
    </EmptyNote>
  );
}
