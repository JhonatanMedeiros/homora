import { t, type MessageKey } from '@/i18n';

const events: Record<string, MessageKey> = {
  down: 'alertCenter.event.down',
  up: 'alertCenter.event.up',
  reported: 'alertCenter.event.reported',
  'reported-resolved': 'alertCenter.event.reported-resolved',
  'agent-down': 'alertCenter.silence.agentDown',
  'agent-up': 'alertCenter.silence.agentUp',
  'measurement-down': 'alertCenter.event.measurement-down',
  'measurement-up': 'alertCenter.event.measurement-up',
};
const errors: Record<string, MessageKey> = {
  'Delivery failed': 'alertCenter.error.deliveryFailed',
  'Delivery outcome unknown': 'alertCenter.error.unknown',
  'Delivery expired': 'alertCenter.error.expired',
  'Incident closed or acknowledged': 'alertCenter.error.closed',
  'Discarded after restore': 'alertCenter.error.restore',
  'Opening not delivered': 'alertCenter.error.opening',
  'Recovered before notification window': 'alertCenter.error.recovered',
  'State changed before notification window': 'alertCenter.error.changed',
  'Silenced before delivery': 'alertCenter.error.silenced',
  'Channel unavailable': 'alertCenter.error.channel',
  'Superseded by a later step': 'alertCenter.error.superseded',
  'Awaiting incident': 'alertCenter.error.awaiting',
  Silenced: 'alertCenter.error.silence',
  'Outside notification window': 'alertCenter.error.window',
};
export function alertEventLabel(event: string) {
  const key = Object.hasOwn(events, event) ? events[event] : undefined;
  return key ? t(key) : t('alertCenter.unrecognizedEvent', { event });
}
export function alertErrorLabel(error: string) {
  const match = /^HTTP ([1-5]\d\d)$/u.exec(error);
  if (match) return t('alertCenter.error.http', { code: match[1] });
  const key = Object.hasOwn(errors, error) ? errors[error] : undefined;
  return t(key ?? 'alertCenter.error.deliveryFailed');
}
