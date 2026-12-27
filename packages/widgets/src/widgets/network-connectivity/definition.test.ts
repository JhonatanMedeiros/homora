import { describe, expect, it } from 'vitest';
import { isPortableWidget } from '../../index.js';
import { widgetNetworkConnectivityWidget } from './definition.js';

describe('network connectivity widget', () => {
  it('takes no configuration and travels with an export', () => {
    expect(widgetNetworkConnectivityWidget.parseConfig({})).toEqual({});
    expect(widgetNetworkConnectivityWidget.parseConfig(null)).toBeNull();
    expect(widgetNetworkConnectivityWidget.parseConfig({ address: '192.0.2.1' })).toBeNull();
    expect(isPortableWidget(widgetNetworkConnectivityWidget)).toBe(true);
  });
});
