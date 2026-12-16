import { Button } from '@homora/ui/button';
import { SummaryStrip } from '@/components/summary-strip';
import { t } from '@/i18n';

const count = (value: number | null) => (value === null ? '–' : value);

/** What needs attention at a glance, in one line: waiting proposals, active agents, approvals and the review period. */
export function AgentsSummary({
  pending,
  active,
  approved,
  ttl,
  onChangeTtl,
}: {
  pending: number | null;
  active: number | null;
  approved: number | null;
  ttl: string;
  onChangeTtl: () => void;
}) {
  return (
    <SummaryStrip
      items={[
        {
          label: t('agents.summary.pending'),
          value: count(pending),
          tone: (pending ?? 0) > 0 ? 'accent' : 'default',
        },
        { label: t('agents.summary.active'), value: count(active) },
        { label: t('agents.summary.approved'), value: count(approved) },
      ]}
      trailing={
        <>
          <dt className="text-sm text-muted-foreground">{t('agents.summary.period')}</dt>
          <dd className="flex items-center gap-2 font-mono text-sm tabular-nums">
            {t('agents.minutes', { count: ttl })}
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 font-sans"
              onClick={onChangeTtl}
            >
              {t('agents.change')}
            </Button>
          </dd>
        </>
      }
    />
  );
}
