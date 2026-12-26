// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { MonitoringConnectivity } from '../../../monitoring.js';
import { WidgetHostProvider, type WidgetHost } from '../../../ui/host.js';
import { widgetUI } from './index.js';

afterEach(cleanup);

const show = (readConnectivity: () => Promise<MonitoringConnectivity>) => {
  const monitoring = { readConnectivity } as unknown as WidgetHost['monitoring'];
  return render(
    <WidgetHostProvider value={{ locale: 'en', t: (key) => key, monitoring }}>
      <widgetUI.View config={{}} />
    </WidgetHostProvider>,
  );
};
const reference = {
  id: 1,
  name: 'Router',
  kind: 'private' as const,
  state: 'ok' as const,
  stale: false,
  lastAttempt: null,
  latencyMs: 0,
  uptimePct: null,
  measuredChecks: 0,
  unknownChecks: 0,
};

describe('network connectivity view', () => {
  it('says how to start when nothing is marked', async () => {
    show(async () => ({ generatedAt: 1, items: [], total: 0 }));
    expect(await screen.findByText('netConnectivity.empty')).toBeTruthy();
  });

  it('states each destination in words and does not show an old reading as current', async () => {
    show(async () => ({
      generatedAt: 1,
      items: [reference, { ...reference, id: 2, name: 'External', stale: true }],
      total: 3,
    }));
    expect(await screen.findByText('netConnectivity.ok')).toBeTruthy();
    // The old reading keeps what it last said.
    expect(screen.getByText('netConnectivity.ok · netConnectivity.stale')).toBeTruthy();
    expect(screen.getByText('netConnectivity.more')).toBeTruthy();
  });

  it('reports a source that cannot be read', async () => {
    show(async () => {
      throw new Error('down');
    });
    expect((await screen.findByRole('alert')).textContent).toBe('netConnectivity.error');
  });
});
