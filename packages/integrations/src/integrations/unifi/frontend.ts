import { definePresentation, type WidgetStat } from '../../frontend.js';
import { parseSummary, type UnifiDeviceGroup } from './contracts.js';

const dash = '—';

/** An unavailable section is a dash, never zero. The official gaps are always named. */
export function createUnifiPresentation(t: (key: string) => string) {
  return definePresentation({
    placeholderCount: 7,
    stats(value): WidgetStat[] | null {
      const data = parseSummary(value);
      if (!data) return null;
      const missing = data.unavailable.devices === 'incomplete' ? t('unifi.incomplete') : dash;
      const group = (label: string, item: UnifiDeviceGroup | undefined): WidgetStat => ({
        label: t(label),
        value: item ? `${item.online}/${item.total}` : missing,
      });
      const devices = data.devices;
      return [
        { label: t('unifi.version'), value: data.applicationVersion ?? dash },
        {
          label: t('unifi.clients'),
          value: data.clients ? String(data.clients.total) : dash,
        },
        {
          label: t('unifi.devices'),
          value: devices ? `${devices.online}/${devices.total}` : missing,
        },
        group('unifi.ap', devices?.accessPoint),
        group('unifi.switch', devices?.switching),
        group('unifi.gateway', devices?.gateway),
        { label: t('unifi.notReported'), value: t('unifi.notReportedValue') },
      ];
    },
  });
}
