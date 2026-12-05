import { isDegraded, type MonitorSettings, type UptimeBucket } from '@homora/shared';
import { formatNumber, t } from '@/i18n';

/** What one period of the history bar shows; `slow` is an online period above the degraded limit. */
export type BarState = 'up' | 'slow' | 'down' | 'partial' | 'unknown';

export function barState(
  bucket: UptimeBucket,
  settings?: Pick<MonitorSettings, 'degradedLatencyMs'>,
): BarState {
  return bucket.status === 'up' && isDegraded(settings, 'available', bucket.avgLatencyMs)
    ? 'slow'
    : bucket.status;
}

/** Points for a latency sparkline in a `width` x `height` box; gaps (no data) split the line. */
export function sparklinePaths(
  values: (number | null | undefined)[],
  width: number,
  height: number,
): string[] {
  const numbers = values.filter((v): v is number => typeof v === 'number');
  if (numbers.length < 2) return [];
  const max = Math.max(...numbers, 1);
  const pad = 2;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  const paths: string[] = [];
  let current: string[] = [];
  values.forEach((value, index) => {
    if (typeof value !== 'number') {
      if (current.length > 1) paths.push(current.join(' '));
      current = [];
      return;
    }
    const y = height - pad - (value / max) * (height - pad * 2);
    current.push(`${(index * step).toFixed(1)},${y.toFixed(1)}`);
  });
  if (current.length > 1) paths.push(current.join(' '));
  return paths;
}

/** "▲ +0.10 pp" for a change in availability, with the tone it deserves; null without a comparison. */
export function deltaText(
  delta: number | null | undefined,
): { text: string; tone: 'up' | 'down' | 'same' } | null {
  if (typeof delta !== 'number') return null;
  if (delta === 0) return { text: t('detail.delta.same'), tone: 'same' };
  const pp = formatNumber(Math.abs(delta), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return {
    text: t(delta > 0 ? 'detail.delta.up' : 'detail.delta.down', { pp }),
    tone: delta > 0 ? 'up' : 'down',
  };
}
