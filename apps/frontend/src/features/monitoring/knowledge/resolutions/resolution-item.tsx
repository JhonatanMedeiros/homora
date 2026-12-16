import { useState } from 'react';
import { Pencil } from 'lucide-react';
import type { Resolution } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n/index';
import { KnowledgeLink } from '../knowledge-link';
import { recordLine } from '../labels';
import { resolutionPath } from '../paths';
import { ResolutionQuickEdit } from './resolution-quick-edit';

/** One recorded solution with quick inline editing and toast-based undo. */
export function ResolutionItem({ resolution }: { resolution: Resolution }) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex flex-wrap items-start justify-between gap-2 rounded-xl border bg-card p-4">
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium break-words">{resolution.monitor.name}</span>
          <Badge variant="secondary">{t(`knowledge.cause.${resolution.cause}`)}</Badge>
          {resolution.monitor.id === null && (
            <Badge variant="outline">{t('knowledge.sourceMissing')}</Badge>
          )}
        </div>
        <span className="text-sm text-muted-foreground">{recordLine(resolution)}</span>
        {editing ? (
          <ResolutionQuickEdit resolution={resolution} onClose={() => setEditing(false)} />
        ) : (
          <p className="line-clamp-3 text-sm break-words">{resolution.solution}</p>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        {!editing && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t('knowledge.memory.quickEditFor', { name: resolution.monitor.name })}
            onClick={() => setEditing(true)}
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            <span className="max-sm:sr-only">{t('knowledge.memory.quickEdit')}</span>
          </Button>
        )}
        <Button asChild variant="outline" size="sm">
          <KnowledgeLink
            to={resolutionPath(resolution.id)}
            aria-label={t('knowledge.openFor', {
              name: resolution.monitor.name,
              time: formatShortDateTime(resolution.startedAt),
            })}
          >
            {t('knowledge.open')}
          </KnowledgeLink>
        </Button>
      </div>
    </li>
  );
}
