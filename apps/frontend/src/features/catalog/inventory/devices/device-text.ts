import type { DeviceSighting, NetworkDevice } from '@homora/contracts';
import { formatDateTime, t } from '@/i18n';

export const stateName = (state: NetworkDevice['state']) => t(`netdev.state.${state}`);
export const linkName = (link: NetworkDevice['linkType']) => t(`netdev.link.${link}`);

export const lastSeenText = ({ lastSeen }: NetworkDevice) =>
  lastSeen
    ? t('netdev.seen', { time: formatDateTime(lastSeen.at), source: lastSeen.name })
    : t('netdev.never');

export const bandName = (band: NonNullable<DeviceSighting['band']>) =>
  t('netdev.band', { band: t(`netdev.band.${band}`) });

/** dBm when the source states it, else its percentage; nothing when it states neither. */
export const signalText = ({
  signalDbm,
  signalPercent,
}: Pick<DeviceSighting, 'signalDbm' | 'signalPercent'>) => {
  if (signalDbm !== null) return t('netdev.signal.dbm', { value: signalDbm });
  return signalPercent === null ? '' : t('netdev.signal.percent', { value: signalPercent });
};
