import { defineWidget } from '../../index.js';
import { monitoringSources } from '../../monitoring.js';

export const widgetNetworkConnectivityWidget = defineWidget<Record<string, never>>({
  type: 'network-connectivity',
  version: 1,
  locations: ['page'],
  source: monitoringSources.connectivity,
  sizes: ['normal', 'wide'],
  portable: true,
  defaultConfig: {},
  parseConfig(value) {
    if (
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(value).length > 0
    )
      return null;
    return {};
  },
});
