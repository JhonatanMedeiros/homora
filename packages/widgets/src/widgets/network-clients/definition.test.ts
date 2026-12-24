import { describe, expect, it } from 'vitest';
import { isPortableWidget, supportsSource } from '../../index.js';
import { widgetNetworkClientsWidget } from './definition.js';

describe('network clients widget', () => {
  it('binds to an Omada connection and stays out of portable files', () => {
    expect(widgetNetworkClientsWidget.parseConfig({})).toEqual({});
    expect(widgetNetworkClientsWidget.parseConfig({ siteId: 'site' })).toBeNull();
    expect(
      supportsSource(widgetNetworkClientsWidget.source, {
        contract: 'integration:omada',
        version: 1,
      }),
    ).toBe(true);
    expect(isPortableWidget(widgetNetworkClientsWidget)).toBe(false);
  });
});
