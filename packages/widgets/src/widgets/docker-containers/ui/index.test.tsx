// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { readDockerContainers, summarizeDockerState } from '../../../docker-state.js';
import type { DockerSourceStatus, DockerStateReading } from '../../../docker-state.js';
import { WidgetHostProvider, type WidgetHost } from '../../../ui/host.js';
import { en } from '../messages.en.js';
import { ptBR } from '../messages.pt-br.js';
import { DockerContainersContent, widgetUI } from './index.js';
import { DOCKER_REFRESH_MS, useDockerReading, type DockerReading } from './use-reading.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const id = (n: number) => String(n).repeat(64);
function reading(
  containers: unknown[],
  status: DockerSourceStatus = 'current',
): DockerStateReading {
  return {
    generatedAt: 1_700_000_000_000,
    source: { name: '', status, readAt: 1_700_000_000_000 },
    sources: ['', 'NAS'],
    ...summarizeDockerState(readDockerContainers(containers), status === 'current', 20),
  };
}
const translate =
  (messages: Record<string, string>) => (key: string, params?: Record<string, string | number>) =>
    Object.entries(params ?? {}).reduce(
      (text, [name, value]) => text.replace(`{${name}}`, String(value)),
      messages[key] ?? key,
    );
function show(value: DockerReading, messages: Record<string, string> = en) {
  render(
    <WidgetHostProvider value={{ locale: 'en', t: translate(messages) }}>
      <DockerContainersContent reading={value} />
    </WidgetHostProvider>,
  );
}
const ready = (data: DockerStateReading, outdated = false) =>
  ({ status: 'ready', data, outdated }) as const;
const next = () => act(() => vi.advanceTimersByTimeAsync(DOCKER_REFRESH_MS));

it('never calls a running container without a healthcheck healthy', () => {
  show(ready(reading([{ Id: id(1), Names: ['/a'], State: 'running', Status: 'Up 1 day' }])));
  expect(screen.getByText('Healthcheck not reported: 1')).toBeTruthy();
  expect(screen.queryByText(/passing/)).toBeNull();
  expect(screen.getByText('None unhealthy, restarting or dead')).toBeTruthy();
});

it('lists attention first and stopped containers apart, in Portuguese too', () => {
  show(
    ready(
      reading([
        { Id: id(1), Names: ['/broken'], State: 'running', Status: 'Up (unhealthy)' },
        { Id: id(2), Names: ['/job'], State: 'exited' },
      ]),
    ),
    ptBR,
  );
  expect(screen.getByText('Precisam de atenção (1)')).toBeTruthy();
  expect(screen.getByText('Em execução · Healthcheck falhando')).toBeTruthy();
  expect(screen.queryByText('job')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Parados e pausados (1)' }));
  expect(screen.getByText('job')).toBeTruthy();
});

it.each([
  ['unavailable', en['dockerContainers.unavailable']],
  ['never-received', en['dockerContainers.neverReceived']],
  ['disabled', en['dockerContainers.disabled']],
  ['missing', en['dockerContainers.missing']],
] as const)('explains a %s source without counting containers', (status, message) => {
  show(ready(reading([], status)));
  expect(screen.getByText(message)).toBeTruthy();
  expect(screen.queryByText(/Containers:/)).toBeNull();
  expect(screen.queryByText(en['dockerContainers.noAttention'])).toBeNull();
});

it('distinguishes empty, stale, incomplete, loading and failed readings', () => {
  show(ready(reading([])));
  expect(screen.getByText('No containers reported')).toBeTruthy();
  cleanup();
  show(ready(reading([{ Id: id(1), State: 'running' }], 'stale')));
  expect(screen.getByRole('status').textContent).toContain('No recent data');
  expect(screen.queryByText(/Containers:/)).toBeNull();
  expect(screen.queryByText(en['dockerContainers.noAttention'])).toBeNull();
  cleanup();
  show(ready(reading([{ Id: 'bad' }])));
  expect(screen.getByText(en['dockerContainers.incomplete'])).toBeTruthy();
  expect(screen.queryByText(en['dockerContainers.noAttention'])).toBeNull();
  cleanup();
  show({ status: 'loading' });
  expect(screen.getByRole('status')).toBeTruthy();
  cleanup();
  show({ status: 'error' });
  expect(screen.getByRole('alert')).toBeTruthy();
});

it('keeps the last current reading on failure and drops it when the source is turned off', async () => {
  vi.useFakeTimers();
  const good = reading([{ Id: id(1), Names: ['/a'], State: 'dead' }]);
  const read = vi
    .fn<() => Promise<DockerStateReading>>()
    .mockResolvedValueOnce(good)
    .mockResolvedValueOnce(reading([], 'unavailable'))
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(reading([], 'disabled'))
    .mockRejectedValue(new Error('offline'));
  const config = { source: '', limit: 20 };
  const { result } = renderHook(() =>
    useDockerReading(config, read as unknown as WidgetHost['readSource']),
  );
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(result.current).toEqual(ready(good));
  await next();
  expect(result.current).toEqual(ready(good, true));
  await next();
  expect(result.current).toEqual(ready(good, true));
  await next();
  expect(result.current).toMatchObject({ data: { source: { status: 'disabled' } } });
  await next();
  expect(result.current).toEqual({ status: 'error' });
});

it('offers the enabled sources and keeps a removed selection visible', async () => {
  const onChange = vi.fn<(config: unknown) => void>();
  const readSource = vi.fn<() => Promise<DockerStateReading>>(async () => reading([]));
  render(
    <WidgetHostProvider
      value={{
        locale: 'en',
        t: translate(en),
        readSource: readSource as unknown as WidgetHost['readSource'],
      }}
    >
      <widgetUI.Editor config={{ source: 'Gone', limit: 20 }} onChange={onChange} />
    </WidgetHostProvider>,
  );
  await waitFor(() => expect(readSource).toHaveBeenCalled());
  const select = screen.getByRole('combobox', { name: 'Docker source' });
  expect(select.textContent).toContain('Gone');
  fireEvent.keyDown(select, { key: 'ArrowDown' });
  expect(await screen.findByRole('option', { name: 'This host' })).toBeTruthy();
  expect(screen.getByRole('option', { name: 'Gone' })).toBeTruthy();
  fireEvent.click(await screen.findByRole('option', { name: 'NAS' }));
  expect(onChange).toHaveBeenCalledWith({ source: 'NAS', limit: 20 });
});
