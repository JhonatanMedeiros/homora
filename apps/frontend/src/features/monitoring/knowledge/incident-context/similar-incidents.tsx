import { knowledge, type SimilarIncident } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { KnowledgeLink } from '../knowledge-link';
import { durationText, recordLine } from '../labels';
import { resolutionPath } from '../paths';
import { QueryState } from '../query-state';
import { Section } from '../section';

function SimilarItem({ item }: { item: SimilarIncident }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-3">
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
        <span className="font-medium break-words">{item.monitor.name}</span>
        <span className="text-sm text-muted-foreground">
          {recordLine(item)} · {durationText(item)}
        </span>
        <ul aria-label={t('knowledge.similar.matches')} className="flex flex-wrap gap-1">
          {item.matches.map((match) => (
            <li key={match}>
              <Badge variant="outline">{t(`knowledge.similar.match.${match}`)}</Badge>
            </li>
          ))}
        </ul>
        <p className="text-sm break-words whitespace-pre-wrap">{item.excerpt}</p>
      </div>
      <Button asChild variant="outline" size="sm">
        <KnowledgeLink
          to={resolutionPath(item.resolutionId)}
          aria-label={t('knowledge.openFor', {
            name: item.monitor.name,
            time: formatShortDateTime(item.startedAt),
          })}
        >
          {t('knowledge.open')}
        </KnowledgeLink>
      </Button>
    </li>
  );
}

/** Earlier documented incidents that share recorded facts with this one. */
export function SimilarIncidents({ incidentId }: { incidentId: number }) {
  const query = useApiQuery(knowledge.similar, { params: { incidentId } });
  return (
    <Section title={t('knowledge.similar.title')}>
      <p className="text-sm text-muted-foreground">{t('knowledge.similar.hint')}</p>
      <QueryState query={query} />
      {query.data?.items.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('knowledge.similar.empty')}</p>
      )}
      <ul className="flex flex-col divide-y">
        {query.data?.items.map((item) => (
          <SimilarItem key={item.resolutionId} item={item} />
        ))}
      </ul>
    </Section>
  );
}
