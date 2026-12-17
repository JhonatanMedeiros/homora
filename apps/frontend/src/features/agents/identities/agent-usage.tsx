import { account } from '@homora/contracts';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { proposalUsage, restReads } from './access-map';
import type { Proposal } from './agent-model';

/** What the agent is on record as having done. Only proposals and REST reads are recorded. */
export function AgentUsage({
  agentId,
  proposals,
}: {
  agentId: string;
  proposals: readonly Proposal[];
}) {
  const events = useApiQuery(account.activity, { query: { kind: 'agent', limit: 100 } });
  const usage = proposalUsage(agentId, proposals);
  const reads = events.data ? restReads(agentId, events.data.events) : null;
  const figures = [
    ['agents.usage.submitted', usage.submitted],
    ['agents.usage.approved', usage.approved],
    ['agents.usage.rejected', usage.rejected],
    ['agents.usage.reads', reads?.reduce((sum, [, count]) => sum + count, 0) ?? '…'],
  ] as const;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t('agents.usage')}</h3>
      <dl className="divide-y rounded-lg border text-sm">
        {figures.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 px-3 py-2">
            <dt>{t(label)}</dt>
            <dd className="shrink-0 font-mono tabular-nums">
              {events.isError && value === '…' ? '—' : value}
            </dd>
          </div>
        ))}
      </dl>
      {reads && reads.length > 0 && (
        <ul className="flex flex-col gap-1 font-mono text-xs text-muted-foreground">
          {reads.map(([route, count]) => (
            <li key={route} className="flex justify-between gap-3">
              <span className="min-w-0 break-all">{route}</span>
              <span className="tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      )}
      {events.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t('agents.usage.unavailable')}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{t('agents.usage.note')}</p>
    </section>
  );
}
