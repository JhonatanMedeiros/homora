import { Link } from 'react-router';
import { BookOpen, Plus } from 'lucide-react';
import type { RunbookSummary } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@homora/ui/empty';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import { newRunbookPath } from '../paths';
import { RunbookList } from '../runbooks/index';

export function NewRunbookButton() {
  return (
    <Button asChild size="sm" className="self-start">
      <Link to={newRunbookPath}>
        <Plus aria-hidden="true" />
        {t('knowledge.runbook.new')}
      </Link>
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
  if (filtered) return <EmptyNote>{t('knowledge.library.noMatch')}</EmptyNote>;
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BookOpen aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{t('knowledge.view.library')}</EmptyTitle>
        <EmptyDescription>{t('knowledge.library.empty')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline" size="sm">
          <Link to={newRunbookPath}>
            <Plus aria-hidden="true" />
            {t('knowledge.runbook.new')}
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
