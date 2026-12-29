import { definePresentation, type NumberFormat, type WidgetStat } from '../../frontend.js';
import { parseSummary } from './contracts.js';

const dash = () => '—';
/** Interfaces shown with their counters; a router with more keeps the summary readable. */
const SHOWN = 6;
const NOT_READ_KEYS: Record<string, string> = {
  'system resource': 'mikrotik.notRead.systemResource',
  interface: 'mikrotik.notRead.interface',
};

function uptime(seconds: number | null) {
  if (seconds === null) return dash();
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  if (days > 0) return `${days} d ${hours} h`;
  return `${hours} h ${Math.floor((seconds % 3600) / 60)} min`;
}

/** What could not be read is shown as the dash, never as zero. */
export function createMikroTikPresentation(t: (key: string) => string, format: NumberFormat) {
  // A total, never a rate. No-break spaces: a line must not end between a number and its unit.
  const bytes = (value: number | null) =>
    value === null ? dash() : format.bytes(value).replace(/\s/g, '\u00A0');
  return definePresentation({
    placeholderCount: 4,
    stats(value): WidgetStat[] | null {
      const data = parseSummary(value);
      if (!data) return null;
      const { interfaces } = data;
      const up = interfaces?.filter((item) => item.up === true).length;
      const stats: WidgetStat[] = [
        { field: 'version', label: t('mikrotik.version'), value: data.version ?? dash() },
        { field: 'uptime', label: t('mikrotik.uptime'), value: uptime(data.uptimeSeconds) },
        {
          field: 'interfacesUp',
          label: t('mikrotik.interfacesUp'),
          value: interfaces ? `${up}/${interfaces.length}` : dash(),
        },
      ];
      for (const item of interfaces?.slice(0, SHOWN) ?? [])
        stats.push({
          field: 'interfaces',
          label: `${item.name} · ${t('mikrotik.receivedSent')}`,
          value: `${bytes(item.rxBytes)} / ${bytes(item.txBytes)}`,
        });
      if (interfaces && interfaces.length > SHOWN)
        stats.push({
          field: 'interfaces',
          label: t('mikrotik.moreInterfaces'),
          value: String(interfaces.length - SHOWN),
        });
      if (data.notRead.length > 0)
        stats.push({
          field: 'notice',
          label: t('mikrotik.notRead'),
          value: data.notRead
            .map((item) => (NOT_READ_KEYS[item] ? t(NOT_READ_KEYS[item]) : item))
            .join(', '),
        });
      return stats;
    },
  });
}
