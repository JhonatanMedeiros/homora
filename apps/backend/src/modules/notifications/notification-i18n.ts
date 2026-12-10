import { splitDurationMs } from '@homora/utils';
import { createInstance } from 'i18next';
import type { Locale } from '@homora/i18n';
import { notificationEnglish, notificationPortuguese } from '@homora/i18n/notifications';
import type { NotificationEvent, TransportNotificationEvent } from './notification-transitions.js';
import type { AlertGroupSummary } from './alert-group-summary.js';

const i18n = createInstance();
void i18n.init({
  initAsync: false,
  fallbackLng: 'en',
  resources: {
    en: { translation: notificationEnglish },
    'pt-BR': { translation: notificationPortuguese },
  },
});

function durationText(event: NotificationEvent, t: (key: string) => string) {
  if (event.outageDurationMs === undefined) return null;
  const duration = splitDurationMs(event.outageDurationMs);
  const parts: string[] = [];
  for (const [unit, value] of [
    ['day', duration.days],
    ['hour', duration.hours],
    ['minute', duration.minutes],
    ['second', duration.seconds],
  ] as const)
    if (value) parts.push(`${value} ${t(unit)}`);
  const label = event.event === 'reported-resolved' ? 'reportedDuration' : 'duration';
  return `${t(label)}: ${parts.join(' ') || `0 ${t('second')}`}`;
}

export function notificationText(
  locale: Locale,
  event: TransportNotificationEvent,
  group?: AlertGroupSummary,
): string {
  const t = (key: string) => i18n.t(key, { lng: locale, defaultValue: key });
  if (event.event.startsWith('capacity-') && 'capacity' in event) {
    const metric = t(`capacity-${event.capacity.metric}`);
    const number = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return [
      `Homora · ${t(event.event)}`,
      event.service.name,
      metric,
      `${t('capacity-value')}: ${number.format(event.capacity.value)}%`,
      `${t('capacity-threshold')}: ${number.format(event.capacity.threshold)}%`,
    ].join('\n');
  }
  if ('capacity' in event) throw new Error('Invalid capacity notification');
  if (group)
    return [
      `Homora · ${t('grouped')} (${group.count})`,
      ...group.events.map((item) => `${item.serviceName} · ${t(item.event)} · ${item.at}`),
      ...(group.count > group.events.length ? [`+${group.count - group.events.length}`] : []),
    ].join('\n');
  const icon = { down: '🔴', up: '✅', reported: '📣', 'reported-resolved': '✅' }[event.event];
  const agent = event.event === 'down' || event.event === 'up' ? event.agent : undefined;
  const measurement =
    event.event === 'down' || event.event === 'up' ? event.measurement : undefined;
  const title = agent
    ? `agent-${event.event}`
    : measurement
      ? `measurement-${event.event}`
      : event.event;
  const lines = [`${icon} Homora · ${t(event.followUp?.kind ?? title)}`, event.service.name];
  if (event.event === 'reported' || event.event === 'reported-resolved') {
    // Operator text, sent as plain text to channels the operator configured.
    lines.push(`${t('phase')}: ${t(event.phase)}`, event.message);
  } else {
    const reason = t(event.reason);
    lines.push(
      `${t('detail')}: ${reason}${event.httpStatus === null ? '' : ` · HTTP ${event.httpStatus}`}`,
    );
    if (event.latencyMs !== null) lines.push(`${t('latency')}: ${event.latencyMs} ms`);
    if (agent) lines.push(`${t('monitors')}: ${agent.monitors}`);
    if (measurement) lines.push(`${t('monitors')}: ${measurement.monitors}`);
  }
  if (event.openingUncertain) lines.push(t('openingUncertain'));
  const duration = durationText(event, t);
  if (duration) lines.push(duration);
  return lines.join('\n');
}

export function notificationSubject(
  locale: Locale,
  event: TransportNotificationEvent,
  group?: AlertGroupSummary,
): string {
  if (group) return `Homora: ${i18n.t('grouped', { lng: locale })} (${group.count})`;
  const name = event.service.name.replaceAll(/[\r\n]+/gu, ' ').slice(0, 120);
  const key =
    (event.event === 'down' || event.event === 'up') && event.agent
      ? `agent-${event.event}`
      : (event.event === 'down' || event.event === 'up') && event.measurement
        ? `measurement-${event.event}`
        : event.event;
  const label = ('followUp' in event ? event.followUp?.kind : undefined) ?? key;
  const state = i18n.t(label, { lng: locale, defaultValue: label });
  return `Homora: ${name} — ${state}`;
}
