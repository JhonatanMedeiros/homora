import { defineWidget } from '../../index.js';

export const widgetNetworkClientsWidget = defineWidget<Record<string, never>>({
  type: 'network-clients',
  version: 1,
  locations: ['page'],
  // The summary the Omada connection already reads; no other request is made.
  source: { contract: 'integration:omada', version: 1 },
  sizes: ['normal', 'wide'],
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
