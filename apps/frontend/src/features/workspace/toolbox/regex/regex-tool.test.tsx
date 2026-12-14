// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession } from '../tool-session';
import { matchRegex } from './regex-engine';
import RegexTool from './regex-tool';

class FakeWorker {
  listeners = new Map<string, ((event: { data: unknown }) => void)[]>();
  terminated = false;
  terminate() {
    this.terminated = true;
  }
  addEventListener(type: string, listener: (event: { data: unknown }) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  postMessage(data: {
    id: number;
    pattern: string;
    flags: string;
    text: string;
    replacement: string;
  }) {
    queueMicrotask(() => {
      if (this.terminated) return;
      const result = matchRegex({ ...data, deadline: Date.now() + 5_000 });
      for (const listener of this.listeners.get('message') ?? []) {
        listener({ data: { id: data.id, result } });
      }
    });
  }
}

afterEach(() => {
  cleanup();
  discardToolSession();
  vi.unstubAllGlobals();
});

it('shows captures and a preview without changing the sample or inserting HTML', async () => {
  vi.stubGlobal('Worker', FakeWorker);
  render(
    <MemoryRouter>
      <RegexTool services={[]} />
    </MemoryRouter>,
  );
  expect(await screen.findByText('port [8080] and port [443]')).toBeTruthy();
  expect(screen.getByText(/Correspondências: 2/)).toBeTruthy();
  expect(screen.getAllByText(/8080/).length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: 'Global (g)', pressed: true })).toBeTruthy();
  const editor = screen.getByLabelText('Texto de exemplo');
  if (!(editor instanceof HTMLTextAreaElement)) throw new TypeError('editor');
  expect(editor.value).toBe('port 8080 and port 443');
  fireEvent.change(screen.getByLabelText('Padrão'), { target: { value: '(' } });
  expect((await screen.findAllByText(/não é JavaScript válido/)).length).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText('Padrão'), { target: { value: 'img' } });
  fireEvent.change(editor, { target: { value: '<img src=x>' } });
  expect(await screen.findByText('img', { selector: 'mark' })).toBeTruthy();
  expect(document.querySelector('img')).toBeNull();
});

it('reports a worker that cannot start and recovers with a new pattern', async () => {
  vi.stubGlobal('Worker', function UnavailableWorker() {
    throw new Error('unavailable');
  });
  render(
    <MemoryRouter>
      <RegexTool services={[]} />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/O cálculo parou/)).toBeTruthy();
  vi.stubGlobal('Worker', FakeWorker);
  fireEvent.change(screen.getByLabelText('Texto de exemplo'), { target: { value: 'port 9' } });
  expect(await screen.findByText('port [9]')).toBeTruthy();
});
