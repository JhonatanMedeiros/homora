import { isDegraded, type MonitorSettings, type UptimeBucket } from '@homora/shared';
import { formatNumber, t } from '@/i18n/index';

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

/** The color of each state; a partly failed bucket is failure over success. */
const MINI_BAR_FILLS: Record<BarState, [fill: string, y: number, height: number][]> = {
  up: [['fill-success/85', 0, 2]],
  slow: [['fill-warning', 0, 2]],
  down: [['fill-destructive', 0, 2]],
  partial: [
    ['fill-destructive', 0, 1],
    ['fill-success/85', 1, 1],
  ],
  unknown: [['fill-border', 0, 2]],
};

/** Bars 3 units wide with 1 unit between them, joined into one path per color. */
export function miniBarPaths(states: BarState[]) {
  const paths = new Map<string, string>();
  states.forEach((state, index) => {
    for (const [fill, y, height] of MINI_BAR_FILLS[state])
      paths.set(fill, `${paths.get(fill) ?? ''}M${index * 4} ${y}h3v${height}h-3z`);
  });
  return [...paths].map(([fill, d]) => ({ fill, d }));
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

/** Change in percentage points, two decimals; null when either side is unknown. */
export function deltaPoints(current: number | null, previous?: number | null) {
  if (current === null || typeof previous !== 'number') return null;
  return Math.round((current - previous) * 100) / 100;
}
