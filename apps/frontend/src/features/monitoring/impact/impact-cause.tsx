import type { ImpactCause } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { t } from '@/i18n';
import { ImpactEntries, NodeLink, Steps, type Nodes } from './impact-entries';
import { contraryText, nodeName, supportText, unknownText } from './impact-text';

type Props = {
  cause: ImpactCause;
  nodes: Nodes;
  onNavigate?: () => void;
  /** The cause is the very service whose incident is shown, so it is not offered as its cause. */
  own?: boolean;
};

function Evidence({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-medium">{title}</p>
      <ul className="m-0 list-disc pl-5">
        {lines.map((line) => (
          <li key={line} className="break-words">
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ImpactCauseItem({ cause, nodes, onNavigate, own = false }: Props) {
  const name = (key: string | null) => nodeName(nodes.get(key ?? ''), key);
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border p-3 text-sm">
      <div className="flex flex-col items-start gap-1">
        {own ? (
          <p>{t('impact.ownCause')}</p>
        ) : (
          <>
            <Badge variant={cause.strength === 'probable' ? 'default' : 'secondary'}>
              {t(`impact.${cause.strength}`)}
            </Badge>
            {(cause.kind === 'equipment' || cause.kind === 'dependency') && (
              <p className="text-muted-foreground">{t(`impact.kind.${cause.kind}`)}</p>
            )}
          </>
        )}
        <p className="text-base">
          <NodeLink nodeKey={cause.key} nodes={nodes} onNavigate={onNavigate} />
        </p>
        {cause.host.length > 0 && (
          <Steps
            label={t('impact.runsOn')}
            steps={cause.host}
            nodes={nodes}
            onNavigate={onNavigate}
          />
        )}
      </div>
      <Evidence
        title={t('impact.supporting')}
        lines={cause.supporting.map((item) => supportText(item, name))}
      />
      {cause.contrary.length > 0 ? (
        <Evidence
          title={t('impact.contrary')}
          lines={cause.contrary.map((item) => contraryText(item, name))}
        />
      ) : (
        <p className="text-muted-foreground">{t('impact.noContrary')}</p>
      )}
      {cause.unknown.length > 0 && (
        <Evidence
          title={t('impact.notKnown')}
          lines={cause.unknown.map((item) => unknownText(item, name))}
        />
      )}
      <div className="flex flex-col">
        <p className="font-medium">{t('impact.affected', { count: cause.affectedTotal })}</p>
        <ImpactEntries entries={cause.affected} nodes={nodes} onNavigate={onNavigate} />
      </div>
    </li>
  );
}
