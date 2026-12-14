import { defineWidget } from '../../index.js';

export type Config = { limit: number };
export const defaultConfig: Config = { limit: 5 };
export const widgetBeszelSummaryWidget = defineWidget<Config>({
  type: 'beszel-summary',
  version: 1,
  locations: ['page'],
  source: { contract: 'integration:beszel', version: 1 },
  sizes: ['normal', 'wide'],
  portable: true,
  defaultConfig,
  parseConfig(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const config = value as Record<string, unknown>;
    if (
      Object.keys(config).some((key) => key !== 'limit') ||
      typeof config.limit !== 'number' ||
      !Number.isInteger(config.limit) ||
      config.limit < 1 ||
      config.limit > 8
    )
      return null;
    return { limit: config.limit };
  },
});
