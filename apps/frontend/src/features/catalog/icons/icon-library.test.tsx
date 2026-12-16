// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { IconCandidate, IconView } from '@homora/shared';
import { ServiceIcon } from '@/components/service-icon';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n';
import { chooseSelectOption } from '@/test-select';
import { IconPicker } from '../icon-picker';
import { IconLibraryDialog } from './icon-library-dialog';

const id = 'a'.repeat(32);
const shared: IconView = {
  id,
  name: 'Router',
  width: 64,
  height: 64,
  bytes: 100,
  tone: 'dark',
  version: 'v1',
  uses: [
    { id: 1, name: 'Gateway' },
    { id: 2, name: 'Access point' },
  ],
};
const preview = 'data:image/webp;base64,AAAA';
const candidates: IconCandidate[] = [
  { key: '0:0', name: 'nas', status: 'valid', preview },
  { key: '0:1', name: 'Router', status: 'collision', preview: `${preview}B` },
  { key: '0:2', name: 'script', status: 'rejected', reason: 'svg-unsafe' },
];

let icons: IconView[];
let writes: { method: string; url: string; body: unknown }[];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  setLocale('en');
  queryClient.clear();
  icons = [shared];
  writes = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
      const method = init?.method ?? 'GET';
      if (method !== 'GET' && url !== '/api/icons/inspect')
        writes.push({ method, url, body: JSON.parse(String(init?.body)) });
      if (url === '/api/icons/inspect') return json({ candidates });
      return json({ icons });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const chooseFile = (label: string) =>
  fireEvent.change(screen.getByLabelText(label, { selector: 'input' }), {
    target: { files: [new File(['x'], 'pack.zip')] },
  });

async function open() {
  render(<IconLibraryDialog onClose={() => {}} />);
  await screen.findByText('Used by cards: 2');
}

it('previews a pack and adds only what is chosen, renaming a clash', async () => {
  await open();
  chooseFile('Upload icons');
  const review = await screen.findByRole('region', { name: 'Review before adding' });
  expect(
    within(review).getByText('The SVG uses scripts, animation or outside references.'),
  ).toBeDefined();
  expect(writes).toEqual([]);
  fireEvent.click(within(review).getByRole('checkbox', { name: 'Add Router' }));
  expect(within(review).getByText('This name is already used.')).toBeDefined();
  expect(button('Add 2').hasAttribute('disabled')).toBe(true);
  fireEvent.change(within(review).getByRole('textbox', { name: 'Name of Router' }), {
    target: { value: 'Router two' },
  });
  fireEvent.click(button('Add 2'));
  await waitFor(() => expect(writes).toHaveLength(1));
  expect(writes[0]!.body).toMatchObject({
    choices: [
      { key: '0:0', name: 'nas' },
      { key: '0:1', name: 'Router two' },
    ],
  });
});

it('shows the cards a new picture changes, or gives one card a copy', async () => {
  await open();
  fireEvent.click(button('Replace the picture of Router'));
  expect(screen.getByText('Cards that show it: Gateway, Access point')).toBeDefined();
  chooseFile('Choose new picture');
  await screen.findByText('pack.zip');
  await chooseSelectOption('Which cards change', 'Only Access point');
  fireEvent.click(button('Save as new copy'));
  await waitFor(() => expect(writes).toHaveLength(1));
  expect(writes[0]).toMatchObject({
    method: 'POST',
    url: '/api/icons',
    body: { choices: [{ key: '0:0', name: 'Router (Access point)', assignTo: 2 }] },
  });
});

it('asks what the cards show before removing an icon in use', async () => {
  await open();
  fireEvent.click(button('Remove Router'));
  expect(screen.getByText('What these cards show instead')).toBeDefined();
  fireEvent.click(button('Remove icon'));
  await waitFor(() => expect(writes).toHaveLength(1));
  expect(writes[0]).toMatchObject({ method: 'DELETE', body: { replacement: '' } });
});

it('draws an uploaded icon and falls back to the initial when it is gone', async () => {
  const { container, rerender } = render(<ServiceIcon icon={`upload:${id}`} name="gateway" />);
  await waitFor(() =>
    expect(container.querySelector('img')?.getAttribute('src')).toBe(`/api/icons/${id}?v=v1`),
  );
  rerender(<ServiceIcon icon={`upload:${'b'.repeat(32)}`} name="gateway" />);
  expect(container.textContent).toBe('G');
});

it('offers uploaded icons in the icon search, with the way into the library', async () => {
  const onChange = vi.fn<(icon: string) => void>();
  render(<IconPicker value="" onChange={onChange} />);
  fireEvent.click(button('Choose icon'));
  fireEvent.click(await screen.findByRole('option', { name: /Router/ }));
  expect(onChange).toHaveBeenCalledWith(`upload:${id}`);
  fireEvent.click(button('Choose icon'));
  fireEvent.click(await screen.findByRole('option', { name: 'Upload and manage icons' }));
  expect(await screen.findByRole('dialog', { name: 'Icon library' })).toBeDefined();
});
