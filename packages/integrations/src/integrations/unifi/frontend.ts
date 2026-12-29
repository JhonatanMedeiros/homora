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
      const group = (
        field: string,
        label: string,
        item: UnifiDeviceGroup | undefined,
      ): WidgetStat => ({
        field,
        label: t(label),
        value: item ? `${item.online}/${item.total}` : missing,
      });
      const devices = data.devices;
      return [
        { field: 'version', label: t('unifi.version'), value: data.applicationVersion ?? dash },
        {
          field: 'clients',
          label: t('unifi.clients'),
          value: data.clients ? String(data.clients.total) : dash,
        },
        {
          field: 'devices',
          label: t('unifi.devices'),
          value: devices ? `${devices.online}/${devices.total}` : missing,
        },
        group('ap', 'unifi.ap', devices?.accessPoint),
        group('switch', 'unifi.switch', devices?.switching),
        group('gateway', 'unifi.gateway', devices?.gateway),
        { field: 'notice', label: t('unifi.notReported'), value: t('unifi.notReportedValue') },
      ];
    },
  });
}
