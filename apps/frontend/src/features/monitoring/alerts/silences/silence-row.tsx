import type { AlertSilence } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { formatDateTime, t } from '@/i18n/index';
import { selectorSummary } from '../rule-editor/index';
import type { SelectorOption } from '../rule-editor/index';
import { CancelSilence } from './cancel-silence';

function SilenceScope({ summary }: { summary: string[] }) {
  return summary.length > 0 ? (
    <ul>
      {summary.map((item) => (
        <li key={item} className="text-sm text-muted-foreground">
          {item}
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-muted-foreground">{t('alertCenter.silence.any')}</p>
  );
}

export function SilenceRow({
  entry,
  now,
  monitors,
  groups,
}: {
  entry: AlertSilence;
  now: number;
  monitors: SelectorOption[];
  groups: SelectorOption[];
}) {
  const status =
    entry.cancelledAt === null ? (entry.endsAt <= now ? 'expired' : 'active') : 'cancelled';
  const summary = selectorSummary(entry.selector, monitors, groups);
  return (
    <li id={`silence-entry-${entry.id}`} tabIndex={-1} className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{entry.reason}</p>
        <Badge variant="outline">{t(`alertCenter.silence.${status}`)}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('alertCenter.silence.by', { actor: entry.author })} ·{' '}
        {t('alertCenter.silence.ends', { date: formatDateTime(entry.endsAt) })}
      </p>
      {entry.cancelledAt !== null && entry.cancelledBy !== null && (
        <p className="text-sm text-muted-foreground">
          {t('alertCenter.silence.cancelledBy', {
            actor: entry.cancelledBy,
            date: formatDateTime(entry.cancelledAt),
          })}
        </p>
      )}
      <SilenceScope summary={summary} />
      {status === 'active' && (
        <div>
          <CancelSilence id={entry.id} />
        </div>
      )}
    </li>
  );
}
