import { knowledge } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { KnowledgeLink } from '../knowledge-link';
import { recordLine } from '../labels';
import { incidentPath } from '../paths';
import { Section } from '../section';

/** Resolved incidents still waiting for someone to write down what happened. */
export function UndocumentedIncidents() {
  const { data } = useApiQuery(knowledge.undocumented);
  if (!data) return null;
  return (
    <Section title={t('knowledge.undocumented')}>
      {data.incidents.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('knowledge.undocumentedEmpty')}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {data.incidents.map((incident) => (
            <li
              key={incident.incidentId}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-medium break-words">{incident.monitorName}</span>
                <span className="text-sm text-muted-foreground">{recordLine(incident)}</span>
              </div>
              <Button asChild variant="outline" size="sm">
                <KnowledgeLink
                  to={incidentPath(incident.incidentId)}
                  aria-label={t('knowledge.recordOn', {
                    name: incident.monitorName,
                    time: formatShortDateTime(incident.startedAt),
                  })}
                >
                  {t('knowledge.record')}
                </KnowledgeLink>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
