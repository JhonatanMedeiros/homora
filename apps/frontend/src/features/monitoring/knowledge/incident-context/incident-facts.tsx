import { formatShortDateTime, t } from '@/i18n/index';
import { formatDuration } from '@/lib/failure-text';
import { failureText } from '../labels';

type Facts = {
  startedAt: number;
  endedAt: number | null;
  reason: string;
  httpStatus: number | null;
};

/** When an incident happened, how long it lasted and what was recorded. */
export function IncidentFactList({ facts }: { facts: Facts }) {
  const rows: [string, string][] = [
    [t('knowledge.started'), formatShortDateTime(facts.startedAt)],
    [
      t('knowledge.ended'),
      facts.endedAt === null ? t('detail.incidents.open') : formatShortDateTime(facts.endedAt),
    ],
    [
      t('knowledge.duration'),
      facts.endedAt === null ? '—' : formatDuration(facts.endedAt - facts.startedAt),
    ],
    [t('knowledge.reason'), failureText(facts)],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-4">
      {rows.map(([term, value]) => (
        <div key={term} className="flex min-w-0 flex-col">
          <dt className="text-xs text-muted-foreground">{term}</dt>
          <dd className="text-sm break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
