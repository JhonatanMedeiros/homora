// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AlertRoutingRule } from '@homora/contracts';
import { queryClient } from '@/lib/server-state';
import { draftRule } from './rule-draft';
import { RuleComparison } from './rule-comparison';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const saved: AlertRoutingRule = {
  id: 4,
  priority: 10,
  enabled: true,
  selector: {},
  action: { kind: 'deliver', channelIds: [2] },
};
const answer = {
  sample: { size: 40, from: 1, to: 2, sufficient: true, minimum: 20 },
  changed: 7,
  movedChannel: 5,
  newlySuppressed: 2,
  noLongerSuppressed: 0,
  groupingChanged: 3,
  silenced: 4,
  channels: [{ id: 2, label: 'Synthetic chat', gained: 0, lost: 5 }],
  examples: [],
};

function open(body: object, rule: AlertRoutingRule | null = saved) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body)));
  vi.stubGlobal('fetch', fetchMock);
  const draft = draftRule(rule, 20);
  draft.channels = [2];
  render(<RuleComparison draft={draft} rule={rule} rules={[saved]} />);
  fireEvent.click(screen.getByRole('button', { name: /comparar|compare/i }));
  return fetchMock;
}

it('sends the draft in place of the saved rule and reports what would change', async () => {
  const fetchMock = open(answer);
  // Exact text: dates in the sample line can also contain a 7, depending on the time zone.
  const changed = await screen.findByText(/^(avisos que mudariam|notices that would change)$/i);
  expect(changed.nextElementSibling?.textContent).toBe('7');
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  expect(String(url)).toContain('/api/alerts/rules/compare');
  const body = JSON.parse(String(init.body)) as { rules: AlertRoutingRule[] };
  expect(body.rules).toHaveLength(1);
  expect(body.rules[0]!.id).toBe(4);
  expect(screen.getByText(/Synthetic chat/)).toBeTruthy();
  expect(screen.getByText(/silenciad|silenced/i)).toBeTruthy();
  expect(screen.getByText(/nada foi enviado|nothing was sent/i)).toBeTruthy();
});

it('adds a new rule with an id of its own and warns about too little history', async () => {
  const fetchMock = open(
    { ...answer, sample: { ...answer.sample, size: 3, sufficient: false } },
    null,
  );
  expect(await screen.findByText(/histórico insuficiente|not enough history/i)).toBeTruthy();
  const body = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body)) as {
    rules: AlertRoutingRule[];
  };
  expect(body.rules.map((rule) => rule.id).sort((a, b) => a - b)).toEqual([4, 5]);
});

function deferred() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it('drops the result when the draft changes, and ignores an answer for an older draft', async () => {
  const first = deferred();
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockImplementationOnce(() => first.promise)
    .mockResolvedValue(new Response(JSON.stringify(answer)));
  vi.stubGlobal('fetch', fetchMock);
  const draft = draftRule(saved, 20);
  draft.channels = [2];
  const { rerender } = render(<RuleComparison draft={draft} rule={saved} rules={[saved]} />);
  fireEvent.click(screen.getByRole('button', { name: /comparar|compare/i }));
  rerender(<RuleComparison draft={{ ...draft, channels: [3] }} rule={saved} rules={[saved]} />);
  first.resolve(new Response(JSON.stringify(answer)));
  await new Promise<void>((done) => {
    setTimeout(done, 0);
  });
  expect(screen.queryByRole('status')).toBeNull();
  expect(
    (screen.getByRole('button', { name: /comparar|compare/i }) as HTMLButtonElement).disabled,
  ).toBe(false);

  fireEvent.click(screen.getByRole('button', { name: /comparar|compare/i }));
  expect(await screen.findByRole('status')).toBeTruthy();
  rerender(<RuleComparison draft={{ ...draft, channels: [2] }} rule={saved} rules={[saved]} />);
  expect(screen.queryByRole('status')).toBeNull();
});

const compareButton = () =>
  screen.getByRole('button', { name: /comparar|compare/i }) as HTMLButtonElement;
const settle = () =>
  new Promise<void>((done) => {
    setTimeout(done, 0);
  });

it('is usable again when an edit made during a request is undone', async () => {
  const first = deferred();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockImplementation(() => first.promise),
  );
  const draft = draftRule(saved, 20);
  draft.channels = [2];
  const view = (channels: number[]) => (
    <RuleComparison draft={{ ...draft, channels }} rule={saved} rules={[saved]} />
  );
  const { rerender } = render(view([2]));
  fireEvent.click(compareButton());
  rerender(view([3]));
  first.resolve(new Response(JSON.stringify(answer)));
  await settle();
  rerender(view([2]));
  expect(compareButton().disabled).toBe(false);
  expect(screen.queryByRole('status')).toBeNull();
});

it('does not let an abandoned request replace a newer one for the same draft', async () => {
  const first = deferred();
  const second = deferred();
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise),
  );
  const draft = draftRule(saved, 20);
  draft.channels = [2];
  const view = (channels: number[]) => (
    <RuleComparison draft={{ ...draft, channels }} rule={saved} rules={[saved]} />
  );
  const { rerender } = render(view([2]));
  fireEvent.click(compareButton());
  rerender(view([3]));
  rerender(view([2]));
  fireEvent.click(compareButton());
  first.resolve(new Response('{}', { status: 500 }));
  await settle();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(compareButton().disabled).toBe(true);
  second.resolve(new Response(JSON.stringify(answer)));
  expect(await screen.findByRole('status')).toBeTruthy();
});
