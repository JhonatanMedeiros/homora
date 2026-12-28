import { definePresentation, type WidgetStat } from '../../frontend.js';
import { parseSummary, type OmadaDeviceGroup } from './contracts.js';

const dash = () => '—';

/** An unavailable section is shown as the dash, never as zero. */
export function createOmadaPresentation(t: (key: string) => string) {
  return definePresentation({
    placeholderCount: 6,
    stats(value): WidgetStat[] | null {
      const data = parseSummary(value);
      if (!data) return null;
      const stats: WidgetStat[] = [
        {
          field: 'clients',
          label: t('omada.clients'),
          value: data.clients ? String(data.clients.total) : dash(),
        },
        {
          field: 'wirelessWired',
          label: t('omada.wirelessWired'),
          value: data.clients ? `${data.clients.wireless} / ${data.clients.wired}` : dash(),
        },
      ];
      const reason = data.clients ? undefined : data.unavailable.clients;
      if (reason === 'collection-disabled' || reason === 'collection-unknown')
        stats.push({
          field: 'notice',
          label: t('omada.clientHistory'),
          value: t(
            reason === 'collection-disabled'
              ? 'omada.collectionDisabled'
              : 'omada.collectionUnknown',
          ),
        });
      const devices = data.devices;
      const missing = data.unavailable.devices === 'incomplete' ? t('omada.incomplete') : dash();
      const group = (key: 'ap' | 'switch' | 'gateway', label: string): WidgetStat => {
        const g: OmadaDeviceGroup | undefined = devices?.[key];
        return { field: key, label: t(label), value: g ? `${g.connected}/${g.total}` : missing };
      };
      stats.push(
        group('ap', 'omada.ap'),
        group('switch', 'omada.switch'),
        group('gateway', 'omada.gateway'),
      );
      if (devices) {
        const unknown = devices.ap.unknown + devices.switch.unknown + devices.gateway.unknown;
        if (unknown > 0)
          stats.push({ field: 'notice', label: t('omada.unknownState'), value: String(unknown) });
        if (devices.other > 0)
          stats.push({
            field: 'otherDevices',
            label: t('omada.otherDevices'),
            value: String(devices.other),
          });
      }
      stats.push({
        field: 'alerts',
        label: t('omada.alerts'),
        value: data.alerts ? String(data.alerts.unresolved) : dash(),
      });
      return stats;
    },
  });
}
