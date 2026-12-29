import { definePresentation, type NumberFormat, type WidgetStat } from '../../frontend.js';
import { parseSummary } from './contracts.js';

const dash = () => '—';
const SHOWN = 6;

function uptime(seconds: number | null) {
  if (seconds === null) return dash();
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  if (days > 0) return `${days} d ${hours} h`;
  return `${hours} h ${Math.floor((seconds % 3600) / 60)} min`;
}

/** What could not be read is the dash, never zero. */
export function createOpnSensePresentation(t: (key: string) => string, format: NumberFormat) {
  const bytes = (value: number) => format.bytes(value).replace(/\s/g, '\u00A0');
  return definePresentation({
    placeholderCount: 4,
    stats(value): WidgetStat[] | null {
      const data = parseSummary(value);
      if (!data) return null;
      const stats: WidgetStat[] = [
        { field: 'version', label: t('opnsense.version'), value: data.version ?? dash() },
        { field: 'uptime', label: t('opnsense.uptime'), value: uptime(data.uptimeSeconds) },
        {
          field: 'states',
          label: t('opnsense.states'),
          value: data.states ? `${data.states.current} / ${data.states.limit}` : dash(),
        },
      ];
      for (const item of data.interfaces?.slice(0, SHOWN) ?? [])
        stats.push({
          field: 'interfaces',
          label: `${item.name} · ${t('opnsense.receivedSent')}`,
          value: `${bytes(item.rxBytes)} / ${bytes(item.txBytes)}`,
        });
      if (data.interfaces && data.interfaces.length > SHOWN)
        stats.push({
          field: 'interfaces',
          label: t('opnsense.moreInterfaces'),
          value: String(data.interfaces.length - SHOWN),
        });
      if (data.interfacesTruncated)
        stats.push({
          field: 'notice',
          label: t('opnsense.interfacesTruncated'),
          value: t('opnsense.interfacesTruncatedValue'),
        });
      if (data.notRead.length > 0)
        stats.push({
          field: 'notice',
          label: t('opnsense.notRead'),
          value: data.notRead.map((item) => t(`opnsense.notRead.${item}`)).join(', '),
        });
      return stats;
    },
  });
}
