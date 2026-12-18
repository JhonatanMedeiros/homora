import type { NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';
import type { MessageKey } from '../i18n/messages.ts';

/** One word for how a service is doing; each has its own color and its own mark. */
export type Tone = 'up' | 'slow' | 'down' | 'unknown' | 'maintenance';

/** A tone in one word. */
export const TONE_WORDS: Record<Tone, MessageKey> = {
  up: 'online',
  slow: 'degraded',
  down: 'offline',
  unknown: 'unknown',
  maintenance: 'maintenance',
};

export const serviceTone = ({
  status,
  degraded,
  maintenance,
}: Pick<DeviceServiceStatus, 'status' | 'degraded' | 'maintenance'>): Tone => {
  if (maintenance) return 'maintenance';
  if (status === 'unavailable') return 'down';
  if (status === 'unknown') return 'unknown';
  return degraded ? 'slow' : 'up';
};

/** The color of the words and marks of a tone, and the quiet background behind them. */
export const toneColors = (colors: NativeColors, tone: Tone) =>
  ({
    up: { color: colors.ok, background: colors.okSoft },
    slow: { color: colors.warn, background: colors.warnSoft },
    down: { color: colors.down, background: colors.downSoft },
    unknown: { color: colors.muted, background: colors.surface },
    maintenance: { color: colors.emberText, background: colors.emberSoft },
  })[tone];

export const statusColor = (
  colors: NativeColors,
  service: Pick<DeviceServiceStatus, 'status' | 'degraded' | 'maintenance'>,
) => toneColors(colors, serviceTone(service)).color;
