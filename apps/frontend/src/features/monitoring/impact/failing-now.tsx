import type { ImpactReport } from '@homora/contracts';
import { Disclosure } from '@homora/ui/disclosure';
import { t } from '@/i18n';
import { CauseSummary } from './incident-cause';
import { ImpactReportView } from './impact-report';
import { nodeName } from './impact-text';

/** Names shown beside the count; the evidence below names them all. */
const NAMED = 3;

/** What the count is of: equipment that is down is one of these seen through its indicator. */
const MONITORS = new Set(['service', 'probe', 'heartbeat']);

/** What is down and why it might be, then the whole report on request. */
export function FailingNow({ report }: { report: ImpactReport }) {
  const confirmed = report.failing - report.unconfirmed;
  const down = report.nodes.filter((node) => node.state === 'down' && MONITORS.has(node.type));
  const names = down.slice(0, NAMED).map((node) => nodeName(node, node.key));
  return (
    <>
      {confirmed > 0 && names.length > 0 ? (
        <p className="font-medium break-words">
          {names.join(', ')}
          {confirmed > names.length ? ` +${confirmed - names.length}` : ''}
        </p>
      ) : null}
      {confirmed > 0 ? <CauseSummary report={report} /> : null}
      {report.unconfirmed > 0 ? (
        <p className="text-muted-foreground">
          {t('impact.unconfirmed', { count: report.unconfirmed })}
        </p>
      ) : null}
      <Disclosure label={t('impact.evidence')}>
        <div className="pt-2">
          <ImpactReportView report={report} />
        </div>
      </Disclosure>
    </>
  );
}
