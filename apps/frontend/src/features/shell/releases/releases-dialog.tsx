import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import { ReleaseEntryCard } from './release-entry-card';
import { ReleaseStatus } from './release-status';
import type { Release } from './release-feed';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status: 'loading' | 'ready' | 'error';
  releases: Release[];
  currentTag: string | null;
  demo?: boolean;
  retry: () => void;
};

export function ReleasesDialog({
  open,
  onOpenChange,
  status,
  releases,
  currentTag,
  demo = false,
  retry,
}: Props) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const normalized = query.trim().toLocaleLowerCase();
  const filtered = releases.filter((release) =>
    `${release.tag} ${release.title} ${release.body}`.toLocaleLowerCase().includes(normalized),
  );
  const index = Math.min(page, Math.max(0, filtered.length - 1));
  const current = filtered[index];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(85svh,48rem)] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t('releases.title')}</DialogTitle>
          <DialogDescription>{t('releases.description')}</DialogDescription>
        </DialogHeader>
        <ReleaseStatus demo={demo} status={status} retry={retry} />
        {status !== 'loading' && releases.length > 0 && (
          <Input
            aria-label={t('releases.search')}
            placeholder={t('releases.search')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        )}
        {status === 'ready' && releases.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('releases.empty')}</p>
        )}
        {releases.length > 0 && !current && (
          <p className="text-sm text-muted-foreground">{t('releases.noResults')}</p>
        )}
        {current && <ReleaseEntryCard release={current} currentTag={currentTag} demo={demo} />}
        {filtered.length > 1 && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {t('releases.page', { current: index + 1, total: filtered.length })}
            </span>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t('releases.previous')}
                disabled={index === 0}
                onClick={() => setPage(index - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t('releases.next')}
                disabled={index >= filtered.length - 1}
                onClick={() => setPage(index + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
