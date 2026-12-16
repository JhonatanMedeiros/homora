import { Check, Minus } from 'lucide-react';
import type { AlertRoutingRule, NotificationChannel, ResponseOf } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { cn } from '@homora/ui/lib/utils';
import { t, type MessageKey } from '@/i18n';
import { selectorSummary, type SelectorOption } from './rule-editor/index';

export type SimulationScenario = {
  monitorId: number | null;
  groupId: number | null;
  eventType: string;
  severity: 'info' | 'warning' | 'critical';
};

type EvalStatus = 'matched' | 'skipped' | 'not-reached' | 'disabled';

function mismatchHint(rule: AlertRoutingRule, scenario: SimulationScenario): MessageKey | null {
  const { monitorIds, groupIds, eventTypes, severities } = rule.selector;
  if (
    monitorIds?.length &&
    (scenario.monitorId === null || !monitorIds.includes(scenario.monitorId))
  )
    return 'alertRules.simMismatchMonitor';
  if (groupIds?.length && (scenario.groupId === null || !groupIds.includes(scenario.groupId)))
    return 'alertRules.simMismatchGroup';
  if (eventTypes?.length && !eventTypes.includes(scenario.eventType as never))
    return 'alertRules.simMismatchEvent';
  if (severities?.length && !severities.includes(scenario.severity))
    return 'alertRules.simMismatchSeverity';
  return null;
}

function channelList(ids: readonly number[], channels: NotificationChannel[]) {
  return ids
    .map((id) => channels.find((channel) => channel.id === id)?.name ?? `#${id}`)
    .join(', ');
}

function ruleOutcome(rule: AlertRoutingRule, channels: NotificationChannel[]) {
  if (rule.action.kind === 'discard') return t('alertRules.discard');
  return channelList(rule.action.channelIds, channels) || t('alertRules.simNone');
}

function RequestSummary({
  scenario,
  monitors,
  groups,
}: {
  scenario: SimulationScenario;
  monitors: SelectorOption[];
  groups: SelectorOption[];
}) {
  const monitor =
    scenario.monitorId === null
      ? null
      : (monitors.find((item) => item.id === scenario.monitorId)?.name ?? `#${scenario.monitorId}`);
  const group =
    scenario.groupId === null
      ? null
      : (groups.find((item) => item.id === scenario.groupId)?.name ?? `#${scenario.groupId}`);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs">
      <span className="font-medium text-muted-foreground">{t('alertRules.simRequest')}:</span>
      {monitor && <Badge variant="outline">{monitor}</Badge>}
      {group && <Badge variant="outline">{group}</Badge>}
      <Badge variant="secondary">{scenario.eventType}</Badge>
      <Badge variant="outline">{t(`alertCenter.severity.${scenario.severity}`)}</Badge>
    </div>
  );
}

function StatusBadge({ status, reason }: { status: EvalStatus; reason: MessageKey | null }) {
  if (status === 'matched') {
    return (
      <Badge variant="default" className="gap-1">
        <Check className="size-3" aria-hidden="true" />
        {t('alertRules.simMatched')}
      </Badge>
    );
  }
  const labelKey =
    status === 'disabled'
      ? 'alertRules.simDisabled'
      : status === 'not-reached'
        ? 'alertRules.simNotReached'
        : 'alertRules.simSkipped';
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <Minus className="size-3 shrink-0" aria-hidden="true" />
      <span>{t(labelKey)}</span>
      {status === 'skipped' && reason && (
        <span className="text-muted-foreground/80">· {t(reason)}</span>
      )}
    </span>
  );
}

/** Walks saved routing rules in priority order and highlights the winning rule and its output. */
export function RuleDecisionTable({
  rules,
  scenario,
  result,
  monitors,
  groups,
  channels,
}: {
  rules: AlertRoutingRule[];
  scenario: SimulationScenario;
  result: ResponseOf<typeof import('@homora/contracts').alertRouting.simulate>;
  monitors: SelectorOption[];
  groups: SelectorOption[];
  channels: NotificationChannel[];
}) {
  const ordered = [...rules].sort((a, b) => a.priority - b.priority || a.id - b.id);
  const matchedIndex =
    result.ruleId === null
      ? -1
      : ordered.findIndex((rule) => rule.enabled && rule.id === result.ruleId);
  const rows = ordered.map((rule, index) => {
    let status: EvalStatus;
    if (!rule.enabled) {
      status = 'disabled';
    } else if (index === matchedIndex) {
      status = 'matched';
    } else if (matchedIndex >= 0 && index > matchedIndex) {
      status = 'not-reached';
    } else {
      status = 'skipped';
    }
    const scope = selectorSummary(rule.selector, monitors, groups);
    return {
      rule,
      status,
      reason: status === 'skipped' ? mismatchHint(rule, scenario) : null,
      scope: scope.length > 0 ? scope.join(' · ') : t('alertCenter.silence.any'),
      outcome: ruleOutcome(rule, channels),
    };
  });
  const defaultMatched = result.ruleId === null;
  const defaultOutcome = result.discarded
    ? t('alertRules.discard')
    : channelList(result.channelIds, channels) || t('alertRules.simNone');

  return (
    <div className="flex flex-col gap-2.5">
      <RequestSummary scenario={scenario} monitors={monitors} groups={groups} />
      <div className="overflow-x-auto rounded-lg border">
        <table
          aria-label={t('alertRules.simTableLabel')}
          className="w-full border-collapse text-left text-xs"
        >
          <thead>
            <tr className="border-b bg-muted/40 text-muted-foreground">
              <th className="px-3 py-2 font-medium">{t('alertRules.simColRule')}</th>
              <th className="px-3 py-2 font-medium">{t('alertRules.simColScope')}</th>
              <th className="px-3 py-2 font-medium">{t('alertRules.simColStatus')}</th>
              <th className="px-3 py-2 font-medium">{t('alertRules.simColOutcome')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ rule, status, reason, scope, outcome }) => (
              <tr
                key={rule.id}
                data-eval-status={status}
                className={cn(
                  status === 'matched' && 'bg-primary/10 font-medium text-foreground',
                  status !== 'matched' && 'text-muted-foreground opacity-75',
                )}
              >
                <td className="px-3 py-2 font-mono whitespace-nowrap tabular-nums">
                  {t('alertRules.priorityValue', { priority: rule.priority })}
                </td>
                <td className="max-w-xs px-3 py-2 break-words">{scope}</td>
                <td className="px-3 py-2">
                  <StatusBadge status={status} reason={reason} />
                </td>
                <td className="px-3 py-2 break-words">{outcome}</td>
              </tr>
            ))}
            <tr
              data-eval-status={defaultMatched ? 'matched' : 'not-reached'}
              className={cn(
                defaultMatched && 'bg-primary/10 font-medium text-foreground',
                !defaultMatched && 'text-muted-foreground opacity-75',
              )}
            >
              <td className="px-3 py-2 whitespace-nowrap">{t('alertRules.simDefaultRow')}</td>
              <td className="px-3 py-2">{t('alertRules.simDefaultScope')}</td>
              <td className="px-3 py-2">
                <StatusBadge status={defaultMatched ? 'matched' : 'not-reached'} reason={null} />
              </td>
              <td className="px-3 py-2 break-words">{defaultMatched ? defaultOutcome : '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
