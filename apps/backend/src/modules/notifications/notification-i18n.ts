import { splitDurationMs } from '@homora/utils';
import { createInstance } from 'i18next';
import type { Locale } from '@homora/i18n';
import { notificationEnglish, notificationPortuguese } from '@homora/i18n/notifications';
import type { NotificationEvent } from './notification-transitions.js';

const i18n = createInstance();
void i18n.init({
  initAsync: false,
  fallbackLng: 'en',
  resources: {
    en: { translation: notificationEnglish },
    'pt-BR': { translation: notificationPortuguese },
  },
});

export function notificationText(locale: Locale, event: NotificationEvent): string {
  const t = (key: string) => i18n.t(key, { lng: locale, defaultValue: key });
  const icon = { down: '🔴', up: '✅', reported: '📣', 'reported-resolved': '✅' }[event.event];
  const agent = event.event === 'down' || event.event === 'up' ? event.agent : undefined;
  const title = agent ? `agent-${event.event}` : event.event;
  const lines = [`${icon} Homora · ${t(title)}`, event.service.name];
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
  }
  if (event.outageDurationMs !== undefined) {
    const duration = splitDurationMs(event.outageDurationMs);
    const parts: string[] = [];
    for (const [unit, value] of [
      ['day', duration.days],
      ['hour', duration.hours],
      ['minute', duration.minutes],
      ['second', duration.seconds],
    ] as const) {
      if (value) parts.push(`${value} ${t(unit)}`);
    }
    const label = event.event === 'reported-resolved' ? 'reportedDuration' : 'duration';
    lines.push(`${t(label)}: ${parts.join(' ') || `0 ${t('second')}`}`);
  }
  return lines.join('\n');
}

export function notificationSubject(locale: Locale, event: NotificationEvent): string {
  const name = event.service.name.replaceAll(/[\r\n]+/gu, ' ').slice(0, 120);
  const key =
    (event.event === 'down' || event.event === 'up') && event.agent
      ? `agent-${event.event}`
      : event.event;
  const state = i18n.t(key, { lng: locale, defaultValue: key });
  return `Homora: ${name} — ${state}`;
}
