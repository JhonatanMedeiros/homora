// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { WidgetHostProvider, type WidgetHost } from '../../../ui/host.js';
import { widgetUI } from './index.js';

afterEach(cleanup);

const show = (connectionReading?: WidgetHost['connectionReading']) =>
  render(
    <WidgetHostProvider value={{ locale: 'en', t: (key) => key, connectionReading }}>
      <widgetUI.View config={{}} />
    </WidgetHostProvider>,
  );

describe('network clients view', () => {
  it('shows a measured zero and marks an old reading', () => {
    show({
      status: 'ready',
      stale: true,
      data: { clients: { total: 0, wired: 0, wireless: 0 } },
    });
    expect(screen.getAllByText('0')).toHaveLength(3);
    expect(screen.getByText('netClients.stale')).toBeTruthy();
  });

  it('explains disabled collection, failure and a missing connection', () => {
    show({
      status: 'ready',
      stale: false,
      data: { clients: null, unavailable: { clients: 'collection-disabled' } },
    });
    expect(screen.getByText('netClients.disabled')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
    cleanup();
    show({ status: 'error' });
    expect(screen.getByRole('alert').textContent).toBe('netClients.error');
    cleanup();
    show();
    expect(screen.getByText('netClients.preview')).toBeTruthy();
  });
});
