// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { WidgetHostProvider, type WidgetHost } from '../../../ui/host.js';
import { defaultCertificateConfig } from '../definition.js';
import { en } from '../messages.en.js';
import { ptBR } from '../messages.pt-br.js';
import { CertificateView } from './index.js';

type MonitoringApi = NonNullable<WidgetHost['monitoring']>;
type ReadCertificates = NonNullable<MonitoringApi['readCertificates']>;
type OpenMonitor = NonNullable<WidgetHost['openMonitor']>;

const tStale = (key: string) => en[key as keyof typeof en] ?? key;
const tEmpty = (key: string) => en[key as keyof typeof en] ?? key;
const tError = (key: string) => en[key as keyof typeof en] ?? key;

afterEach(cleanup);
it.each([
  ['en', en],
  ['pt-BR', ptBR],
] as const)('shows prior readings and opens service details in %s', async (locale, messages) => {
  const openMonitor = vi.fn<OpenMonitor>();
  const now = Date.now();
  const readCertificates = vi.fn<ReadCertificates>().mockResolvedValue({
    generatedAt: now,
    total: 6,
    missingFilter: false,
    items: [
      {
        id: 1,
        name: 'Service',
        expiresAt: now - 3600000,
        observedAt: now - 60000,
        stale: true,
        state: 'down',
      },
    ],
  });
  const t = (key: string, params?: Record<string, string | number>) =>
    Object.entries(params ?? {}).reduce(
      (text, [k, value]) => text.replace(`{${k}}`, String(value)),
      messages[key as keyof typeof messages] ?? key,
    );
  render(
    <WidgetHostProvider
      value={{
        locale,
        t,
        openMonitor,
        monitoring: {
          readCertificates,
          readSummary: vi.fn<MonitoringApi['readSummary']>(),
          readScopes: vi.fn<MonitoringApi['readScopes']>(),
        },
      }}
    >
      <CertificateView config={defaultCertificateConfig} />
    </WidgetHostProvider>,
  );
  const button = await screen.findByRole('button', { name: /Service/ });
  expect(button.textContent).toContain(messages['certificate.expired']);
  expect(screen.getByText(/Service/)).toBeTruthy();
  expect(
    screen.getByText(locale === 'en' ? /Previous reading observed/ : /Leitura anterior observada/),
  ).toBeTruthy();
  fireEvent.click(button);
  expect(openMonitor).toHaveBeenCalledWith(1, true);
});

it('keeps failed refreshes marked stale and updates after renewal', async () => {
  vi.useFakeTimers();
  const now = Date.now();
  const item = {
    id: 1,
    name: 'Service',
    expiresAt: now + 1000,
    observedAt: now,
    stale: false,
    state: 'down' as const,
  };
  const data = (expiresAt: number) => ({
    generatedAt: Date.now(),
    total: 1,
    missingFilter: false,
    items: [{ ...item, expiresAt }],
  });
  const readCertificates = vi
    .fn<ReadCertificates>()
    .mockResolvedValueOnce(data(item.expiresAt))
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockImplementation(async () => data(Date.now() + 90 * 86_400_000));
  try {
    await act(async () => {
      render(
        <WidgetHostProvider
          value={{
            locale: 'en',
            t: tStale,
            openMonitor: vi.fn<OpenMonitor>(),
            monitoring: {
              readCertificates,
              readSummary: vi.fn<MonitoringApi['readSummary']>(),
              readScopes: vi.fn<MonitoringApi['readScopes']>(),
            },
          }}
        >
          <CertificateView config={defaultCertificateConfig} />
        </WidgetHostProvider>,
      );
    });
    expect(screen.getByText('Expiring soon')).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(screen.getByText('Expired')).toBeTruthy();
    expect(screen.getByText(en['certificate.stale'])).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(screen.getByText('Not expired')).toBeTruthy();
    expect(screen.queryByText(en['certificate.stale'])).toBeNull();
  } finally {
    cleanup();
    vi.useRealTimers();
  }
});

it.each([
  [
    'empty',
    { generatedAt: Date.now(), total: 0, missingFilter: false, items: [] },
    en['certificate.empty'],
  ],
  [
    'missing',
    { generatedAt: Date.now(), total: 0, missingFilter: true, items: [] },
    en['certificate.missing'],
  ],
])('distinguishes %s from failure', async (_name, data, expected) => {
  render(
    <WidgetHostProvider
      value={{
        locale: 'en',
        t: tEmpty,
        monitoring: {
          readCertificates: vi.fn<ReadCertificates>().mockResolvedValue(data),
          readSummary: vi.fn<MonitoringApi['readSummary']>(),
          readScopes: vi.fn<MonitoringApi['readScopes']>(),
        },
      }}
    >
      <CertificateView config={defaultCertificateConfig} />
    </WidgetHostProvider>,
  );
  expect(await screen.findByText(expected)).toBeTruthy();
});

it('shows an error when the initial source request fails', async () => {
  render(
    <WidgetHostProvider
      value={{
        locale: 'en',
        t: tError,
        monitoring: {
          readCertificates: vi.fn<ReadCertificates>().mockRejectedValue(new Error('unavailable')),
          readSummary: vi.fn<MonitoringApi['readSummary']>(),
          readScopes: vi.fn<MonitoringApi['readScopes']>(),
        },
      }}
    >
      <CertificateView config={defaultCertificateConfig} />
    </WidgetHostProvider>,
  );
  expect((await screen.findByRole('alert')).textContent).toBe(en['certificate.error']);
});
