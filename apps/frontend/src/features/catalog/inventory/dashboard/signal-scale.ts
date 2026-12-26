/** The scale the clients are placed on, from -90 to -30 dBm in columns of 5. */
import type { WifiClient } from '@homora/contracts';
import { WEAK_SIGNAL_DBM } from '@homora/shared';
import { t } from '@/i18n';
import { FAIR_SIGNAL_DBM } from '../wifi/index';

export const SIGNAL_SCALE = { from: -90, to: -30, step: 5 } as const;
export const SIGNAL_COLUMNS = (SIGNAL_SCALE.to - SIGNAL_SCALE.from) / SIGNAL_SCALE.step;

export type Heard = WifiClient & { signalDbm: number };

export const qualityOf = (dbm: number) => {
  if (dbm <= WEAK_SIGNAL_DBM) return 'weak';
  return dbm <= FAIR_SIGNAL_DBM ? 'fair' : 'good';
};

/** A column ends at its upper edge, so that -70 sits with the weak ones; beyond the scale clamps. */
export const signalColumn = (dbm: number) =>
  Math.min(
    SIGNAL_COLUMNS - 1,
    Math.max(0, Math.ceil((dbm - SIGNAL_SCALE.from) / SIGNAL_SCALE.step) - 1),
  );

export const clientName = (client: WifiClient) =>
  client.device?.name ?? client.hostname ?? client.mac ?? t('netdev.unnamed');
