import type { AlertRoutingRule } from '@homora/contracts';
export type { AlertRoutingRule } from '@homora/contracts';

export type AlertRoutingEvent = {
  monitorId: number | null;
  groupId: number | null;
  eventType: string;
  severity: 'info' | 'warning' | 'critical';
};

export function matchesAlertSelector(
  selector: AlertRoutingRule['selector'],
  event: AlertRoutingEvent,
): boolean {
  return (
    (!selector.monitorIds ||
      (event.monitorId !== null && selector.monitorIds.includes(event.monitorId))) &&
    (!selector.groupIds || (event.groupId !== null && selector.groupIds.includes(event.groupId))) &&
    (!selector.eventTypes || selector.eventTypes.includes(event.eventType)) &&
    (!selector.severities || selector.severities.includes(event.severity))
  );
}

/** First enabled match wins. An unmatched event keeps the existing broadcast behavior. */
export function routeAlert(
  event: AlertRoutingEvent,
  rules: readonly AlertRoutingRule[],
  enabledChannelIds: readonly number[],
): { ruleId: number | null; channelIds: number[]; discarded: boolean } {
  const rule = rules.reduce<AlertRoutingRule | null>((first, candidate) => {
    if (!candidate.enabled || !matchesAlertSelector(candidate.selector, event)) return first;
    if (
      !first ||
      candidate.priority < first.priority ||
      (candidate.priority === first.priority && candidate.id < first.id)
    )
      return candidate;
    return first;
  }, null);
  if (!rule)
    return {
      ruleId: null,
      channelIds:
        event.eventType.startsWith('measurement-') || event.eventType.startsWith('source:')
          ? []
          : [...new Set(enabledChannelIds)],
      discarded: false,
    };
  if (rule.action.kind === 'discard') return { ruleId: rule.id, channelIds: [], discarded: true };
  const enabled = new Set(enabledChannelIds);
  return {
    ruleId: rule.id,
    channelIds: [...new Set(rule.action.channelIds)].filter((id) => enabled.has(id)),
    discarded: false,
  };
}
