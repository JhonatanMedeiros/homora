import { Link } from 'react-router';
import type { ImpactReport } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { ImpactCauseItem } from './impact-cause';
import { ImpactEntries } from './impact-entries';
import { gapText, ownCauseKey } from './impact-text';

export function ImpactReportView({
  report,
  monitorId,
  onNavigate,
}: {
  report: ImpactReport;
  /** Whose incident the report explains, when it is one. */
  monitorId?: number;
  onNavigate?: () => void;
}) {
  const nodes = new Map(report.nodes.map((node) => [node.key, node]));
  const own = monitorId === undefined ? null : ownCauseKey(monitorId);
  const quiet = report.incidentId === null && report.failing === 0;
  // Silence while Homora cannot measure, or has not looked lately, is not good news.
  const unsure = (['measurement-held', 'stale-checks', 'stale-references'] as const).some((gap) =>
    report.gaps.includes(gap),
  );
  return (
    <div className="flex min-w-0 flex-col gap-3 text-sm">
      {quiet && <p>{t(unsure ? 'impact.noneConfirmed' : 'impact.none')}</p>}
      {!quiet && report.causes.length === 0 && <p>{t('impact.noCause')}</p>}
      {report.causes.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {report.causes.map((cause) => (
            <ImpactCauseItem
              key={cause.id}
              cause={cause}
              nodes={nodes}
              own={cause.key === own}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      )}
      {report.unexplainedTotal > 0 && (
        <div className="flex flex-col">
          <p className="font-medium">
            {t('impact.unexplained', { count: report.unexplainedTotal })}
          </p>
          <ImpactEntries entries={report.unexplained} nodes={nodes} onNavigate={onNavigate} />
        </div>
      )}
      {report.unrelated > 0 && <p>{t('impact.unrelated', { count: report.unrelated })}</p>}
      {!quiet || unsure ? (
        <div className="flex flex-col items-start gap-1 text-muted-foreground">
          <p className="font-medium">{t('impact.gaps')}</p>
          <ul className="m-0 list-disc pl-5">
            {report.gaps.map((gap) => (
              <li key={gap}>{gapText(gap)}</li>
            ))}
          </ul>
          {report.gaps.includes('no-references') && (
            <Button asChild variant="outline" className="pointer-coarse:h-11">
              <Link to="/manage/probes" onClick={onNavigate}>
                {t('impact.openProbes')}
              </Link>
            </Button>
          )}
          <p>{t('impact.readOnly')}</p>
        </div>
      ) : null}
    </div>
  );
}
