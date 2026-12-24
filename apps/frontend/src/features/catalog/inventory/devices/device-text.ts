import type { NetworkDevice } from '@homora/contracts';
import { formatDateTime, t } from '@/i18n';

export const stateName = (state: NetworkDevice['state']) => t(`netdev.state.${state}`);
export const linkName = (link: NetworkDevice['linkType']) => t(`netdev.link.${link}`);

export const lastSeenText = ({ lastSeen }: NetworkDevice) =>
  lastSeen
    ? t('netdev.seen', { time: formatDateTime(lastSeen.at), source: lastSeen.name })
    : t('netdev.never');
