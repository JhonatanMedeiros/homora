import { definePresentation, type WidgetStat } from '../../frontend.js';
import { parseSummary } from './contracts.js';

const dash = () => '—';
/** Interfaces shown with their counters; a router with more keeps the summary readable. */
const SHOWN = 6;
const UNITS = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'] as const;

/** A total in bytes, never a rate. A measured zero stays "0 B". */
function bytes(value: number | null) {
  if (value === null) return dash();
  let size = value;
  let unit = 0;
  while (size >= 1000 && unit < UNITS.length - 1) {
    size /= 1000;
    unit += 1;
  }
  // A no-break space: on a narrow screen the line must not end between a number and its unit.
  return `${unit === 0 ? size : size.toFixed(1)}\u00A0${UNITS[unit]}`;
}

function uptime(seconds: number | null) {
  if (seconds === null) return dash();
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  if (days > 0) return `${days} d ${hours} h`;
  return `${hours} h ${Math.floor((seconds % 3600) / 60)} min`;
}

/** What could not be read is shown as the dash, never as zero. */
export function createOpenWrtPresentation(t: (key: string) => string) {
  return definePresentation({
    placeholderCount: 6,
    stats(value): WidgetStat[] | null {
      const data = parseSummary(value);
      if (!data) return null;
      const { interfaces } = data;
      const stats: WidgetStat[] = [
        { label: t('openwrt.version'), value: data.version ?? dash() },
        { label: t('openwrt.uptime'), value: uptime(data.uptimeSeconds) },
        {
          label: t('openwrt.interfacesUp'),
          value: interfaces
            ? `${interfaces.filter((item) => item.up).length}/${interfaces.length}`
            : dash(),
        },
        {
          label: t('openwrt.wirelessInterfaces'),
          value: data.wirelessInterfaces === null ? dash() : String(data.wirelessInterfaces),
        },
      ];
      for (const item of interfaces?.slice(0, SHOWN) ?? [])
        stats.push({
          label: `${item.name} · ${t('openwrt.receivedSent')}`,
          value: `${bytes(item.rxBytes)} / ${bytes(item.txBytes)}`,
        });
      if (interfaces && interfaces.length > SHOWN)
        stats.push({
          label: t('openwrt.moreInterfaces'),
          value: String(interfaces.length - SHOWN),
        });
      if (data.notRead.length > 0)
        stats.push({ label: t('openwrt.notRead'), value: data.notRead.join(', ') });
      return stats;
    },
  });
}
