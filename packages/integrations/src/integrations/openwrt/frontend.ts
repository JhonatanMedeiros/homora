import { definePresentation, type NumberFormat, type WidgetStat } from '../../frontend.js';
import { parseSummary } from './contracts.js';

const dash = () => '—';
/** Interfaces shown with their counters; a router with more keeps the summary readable. */
const SHOWN = 6;
const NOT_READ_KEYS: Record<string, string> = {
  'system board': 'openwrt.notRead.systemBoard',
  'system info': 'openwrt.notRead.systemInfo',
  'network.interface dump': 'openwrt.notRead.interfaces',
  'network.device status': 'openwrt.notRead.deviceStatus',
  'iwinfo devices': 'openwrt.notRead.wireless',
};
function uptime(seconds: number | null) {
  if (seconds === null) return dash();
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  if (days > 0) return `${days} d ${hours} h`;
  return `${hours} h ${Math.floor((seconds % 3600) / 60)} min`;
}

/** What could not be read is shown as the dash, never as zero. */
export function createOpenWrtPresentation(t: (key: string) => string, format: NumberFormat) {
  // A total, never a rate. No-break spaces: a line must not end between a number and its unit.
  const bytes = (value: number | null) =>
    value === null ? dash() : format.bytes(value).replace(/\s/g, '\u00A0');
  return definePresentation({
    placeholderCount: 6,
    stats(value): WidgetStat[] | null {
      const data = parseSummary(value);
      if (!data) return null;
      const { interfaces } = data;
      const stats: WidgetStat[] = [
        { field: 'version', label: t('openwrt.version'), value: data.version ?? dash() },
        { field: 'uptime', label: t('openwrt.uptime'), value: uptime(data.uptimeSeconds) },
        {
          field: 'interfacesUp',
          label: t('openwrt.interfacesUp'),
          value: interfaces
            ? `${interfaces.filter((item) => item.up).length}/${interfaces.length}`
            : dash(),
        },
        {
          field: 'wirelessInterfaces',
          label: t('openwrt.wirelessInterfaces'),
          value: data.wirelessInterfaces === null ? dash() : String(data.wirelessInterfaces),
        },
      ];
      for (const item of interfaces?.slice(0, SHOWN) ?? [])
        stats.push({
          field: 'interfaces',
          label: `${item.name} · ${t('openwrt.receivedSent')}`,
          value: `${bytes(item.rxBytes)} / ${bytes(item.txBytes)}`,
        });
      if (interfaces && interfaces.length > SHOWN)
        stats.push({
          field: 'interfaces',
          label: t('openwrt.moreInterfaces'),
          value: String(interfaces.length - SHOWN),
        });
      if (data.notRead.length > 0)
        stats.push({
          field: 'notice',
          label: t('openwrt.notRead'),
          value: data.notRead
            .map((item) => (NOT_READ_KEYS[item] ? t(NOT_READ_KEYS[item]) : item))
            .join(', '),
        });
      return stats;
    },
  });
}
