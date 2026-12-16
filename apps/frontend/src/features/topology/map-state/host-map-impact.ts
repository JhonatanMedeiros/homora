import { type Impact } from '@/features/topology/hosts';
import { t } from '@/i18n/index';

const IMPACT_TEXT = {
  'host-offline': 'hosts.impact.hostOffline',
  'guest-stopped': 'hosts.impact.guestStopped',
  'service-down': 'hosts.impact.serviceDown',
  unknown: 'hosts.impact.unknown',
} as const;

export const impactText = (impact: Impact) =>
  impact in IMPACT_TEXT ? t(IMPACT_TEXT[impact as keyof typeof IMPACT_TEXT]) : null;
