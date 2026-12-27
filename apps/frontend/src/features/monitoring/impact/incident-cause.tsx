/**
 * The strongest likely cause of one incident, beside the incident. It is read from records and
 * checks, so it always says it is an inference and keeps what speaks against it in view.
 */
import { useState } from 'react';
import { networkImpactRoutes, type ImpactReport } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Disclosure } from '@homora/ui/disclosure';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { ImpactCauseItem } from './impact-cause';
import { contraryText, nodeName, ownCauseKey, supportText, unknownText } from './impact-text';

export function CauseSummary({ report }: { report: ImpactReport }) {
  const nodes = new Map(report.nodes.map((node) => [node.key, node]));
  const cause = report.causes[0];
  if (!cause) return <p className="text-muted-foreground">{t('impact.noCause')}</p>;
  const name = (key: string | null) => nodeName(nodes.get(key ?? ''), key);
  const [supporting] = cause.supporting;
  const [contrary] = cause.contrary;
  const [unknown] = cause.unknown;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="break-words">
        <span className="font-medium">{t(`impact.${cause.strength}`)}:</span> {name(cause.key)}
      </p>
      <p className="break-words text-muted-foreground">
        {[
          supporting ? t('impact.for', { text: supportText(supporting, name) }) : '',
          contrary
            ? t('impact.against', { text: contraryText(contrary, name) })
            : t('impact.noContrary'),
          unknown ? t('impact.openQuestion', { text: unknownText(unknown, name) }) : '',
        ]
          .filter(Boolean)
          .join(' ')}
      </p>
    </div>
  );
}

export function IncidentCause({
  incidentId,
  serviceId,
  initially,
}: {
  incidentId: number;
  /** Whose incident it is: it cannot be offered as the cause of itself. */
  serviceId: number;
  /** Read at once; otherwise only when asked, so that a long list asks for little. */
  initially: boolean;
}) {
  const [asked, setAsked] = useState(initially);
  const report = useApiQuery(
    networkImpactRoutes.get,
    { query: { incident: String(incidentId) } },
    { enabled: asked },
  );
  if (!asked)
    return (
      <Button
        type="button"
        variant="link"
        className="h-auto self-start p-0 pointer-coarse:h-11"
        // Many incidents carry the same words, so the name says which one.
        aria-label={t('impact.showCauseOf', { id: incidentId })}
        onClick={() => setAsked(true)}
      >
        {t('impact.showCause')}
      </Button>
    );
  if (!report.data)
    return (
      <p role="status" className="text-muted-foreground">
        {t(report.isError ? 'impact.failed' : 'impact.loading')}
      </p>
    );
  const nodes = new Map(report.data.nodes.map((node) => [node.key, node]));
  const own = (key: string) => key === ownCauseKey(serviceId);
  // Nothing to weigh: one quiet line, not a box around it.
  if (report.data.causes.length === 0) return <CauseSummary report={report.data} />;
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md border border-dashed p-2">
      {own(report.data.causes[0]!.key) ? (
        <p className="break-words">{t('impact.ownCause')}</p>
      ) : (
        <CauseSummary report={report.data} />
      )}
      <Disclosure label={t('impact.allEvidence')}>
        <ul className="m-0 flex list-none flex-col gap-3 p-0 pt-2">
          {report.data.causes.map((cause) => (
            <ImpactCauseItem key={cause.id} cause={cause} nodes={nodes} own={own(cause.key)} />
          ))}
        </ul>
      </Disclosure>
    </div>
  );
}
