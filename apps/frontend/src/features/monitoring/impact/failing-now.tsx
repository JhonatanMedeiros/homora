import type { ImpactReport } from '@homora/contracts';
import { Disclosure } from '@homora/ui/disclosure';
import { t } from '@/i18n';
import { CauseSummary } from './incident-cause';
import { ImpactReportView } from './impact-report';
import { nodeName } from './impact-text';

/** Names shown beside the count; the evidence below names them all. */
const NAMED = 3;

/** What is down and why it might be, then the whole report on request. */
export function FailingNow({ report }: { report: ImpactReport }) {
  const failing = report.failing > 0;
  const down = report.nodes.filter((node) => node.state === 'down');
  return (
    <>
      {failing && down.length > 0 ? (
        <p className="font-medium break-words">
          {down
            .slice(0, NAMED)
            .map((node) => nodeName(node, node.key))
            .join(', ')}
          {down.length > NAMED ? ` +${down.length - NAMED}` : ''}
        </p>
      ) : null}
      {failing ? <CauseSummary report={report} /> : null}
      <Disclosure label={t('impact.evidence')}>
        <div className="pt-2">
          <ImpactReportView report={report} />
        </div>
      </Disclosure>
    </>
  );
}
