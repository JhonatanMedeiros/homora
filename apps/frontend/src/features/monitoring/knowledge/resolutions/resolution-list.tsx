import type { Resolution } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n/index';
import { KnowledgeLink } from '../knowledge-link';
import { recordLine } from '../labels';
import { resolutionPath } from '../paths';

function ResolutionItem({ resolution }: { resolution: Resolution }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 rounded-xl border bg-card p-4">
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium break-words">{resolution.monitor.name}</span>
          <Badge variant="secondary">{t(`knowledge.cause.${resolution.cause}`)}</Badge>
          {resolution.monitor.id === null && (
            <Badge variant="outline">{t('knowledge.sourceMissing')}</Badge>
          )}
        </div>
        <span className="text-sm text-muted-foreground">{recordLine(resolution)}</span>
        <p className="line-clamp-3 text-sm break-words">{resolution.solution}</p>
      </div>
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
    </li>
  );
}

export function ResolutionList({ resolutions }: { resolutions: Resolution[] }) {
  return (
    <ul aria-label={t('knowledge.memory.list')} className="flex flex-col gap-3">
      {resolutions.map((resolution) => (
        <ResolutionItem key={resolution.id} resolution={resolution} />
      ))}
    </ul>
  );
}
