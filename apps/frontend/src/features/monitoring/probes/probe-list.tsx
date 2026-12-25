import type { ReactNode } from 'react';
import type { Probe } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { CopyButton } from '@/components/copy-button';
import { StatusLight } from '@/components/status-light';
import { LINKED_ROW } from '@/hooks/use-linked-item';
import { t } from '@/i18n';
import { isPrivateHost } from '@/lib/services';
import { describeStatus } from '@/lib/status-text';
import { draftOf, type ProbeDraft } from './probe-model';
import type { useProbes } from './use-probes';
import type { useUptime } from '../uptime/index';

/** What a probe checks: its address, or the remote agent that checks it without one here. */
function ProbeTarget({ probe }: { probe: Probe }) {
  if (probe.agent)
    return (
      <p className="truncate text-sm text-muted-foreground">
        {t('probes.viaAgent', { name: probe.agent.name })}
      </p>
    );
  return (
    <div className="flex items-center gap-1">
      <p className="truncate font-mono text-sm text-muted-foreground">{probe.address}</p>
      <CopyButton
        iconOnly
        variant="ghost"
        text={probe.address}
        label={t('probes.copyAddress')}
        doneLabel={t('probes.copyAddressDone')}
        className="size-6 shrink-0"
      />
    </div>
  );
}

function ProbeActions({
  probe,
  onIncidents,
  onEdit,
  onDelete,
}: {
  probe: Probe;
  onIncidents: (probe: Probe) => void;
  onEdit: (probe: Probe) => void;
  onDelete: (probe: Probe) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('probes.incidents', { name: probe.name })}
        onClick={() => onIncidents(probe)}
      >
        {t('detail.incidents.title')}
      </Button>
      <Button
        variant="outline"
        size="sm"
        aria-label={t('probes.edit', { name: probe.name })}
        onClick={() => onEdit(probe)}
      >
        {t('common.edit')}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        aria-label={t('probes.remove', { name: probe.name })}
        onClick={() => onDelete(probe)}
      >
        {t('common.remove')}
      </Button>
    </div>
  );
}

export function ProbeList({
  probes,
  statuses,
  uptime,
  onIncidents,
  onEdit,
  onDelete,
  related,
}: {
  probes: Probe[];
  statuses: NonNullable<ReturnType<typeof useProbes>['statuses']>;
  uptime: ReturnType<typeof useUptime>;
  onIncidents: (probe: Probe) => void;
  onEdit: (draft: ProbeDraft) => void;
  onDelete: (probe: Probe) => void;
  /** What another part of the app knows about a probe. */
  related?: (probeId: number) => ReactNode;
}) {
  return (
    <ul className="flex flex-col divide-y rounded-xl border bg-card">
      {probes.map((probe) => {
        const blocked = !probe.allowPrivate && isPrivateHost(probe.address);
        const view = describeStatus(statuses[probe.id], blocked, {
          checkType: probe.checkType,
        });
        const summary = uptime[probe.id];
        return (
          <li
            key={probe.id}
            className={`flex flex-wrap items-center gap-x-4 gap-y-2 p-4 ${LINKED_ROW}`}
            data-probe={probe.id}
            tabIndex={-1}
          >
            <StatusLight state={view.state} blocked={view.blocked} label={view.label} />
            <div className="min-w-0 flex-1 basis-48">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-medium">{probe.name}</span>
                <Badge variant="secondary">{t(`check.type.${probe.checkType}`)}</Badge>
                {probe.isPublic && <Badge variant="outline">{t('probes.shared')}</Badge>}
                {probe.connectivityReference && !probe.agent && (
                  <Badge variant="outline">{t('probes.reference.badge')}</Badge>
                )}
              </div>
              <ProbeTarget probe={probe} />
              {view.note && <p className="text-sm text-muted-foreground">{view.note}</p>}
              {related?.(probe.id)}
            </div>
            {summary && typeof summary.uptimePct === 'number' && (
              <span className="font-mono text-sm text-muted-foreground tabular-nums">
                {t('probes.uptime24h', { value: `${summary.uptimePct}%` })}
              </span>
            )}
            <ProbeActions
              probe={probe}
              onIncidents={onIncidents}
              onEdit={(target) => onEdit(draftOf(target))}
              onDelete={onDelete}
            />
          </li>
        );
      })}
    </ul>
  );
}
