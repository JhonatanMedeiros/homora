// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession, isToolDirty } from '../tool-session';
import { JSON_MAX_CHARS } from './json';
import JsonTool from './json-tool';

afterEach(() => {
  cleanup();
  discardToolSession();
  vi.unstubAllGlobals();
});

it('keeps the literal and the repeated key, and a failed file leaves the text', async () => {
  render(
    <MemoryRouter>
      <JsonTool services={[]} />
    </MemoryRouter>,
  );
  expect(screen.getAllByText(/9007199254740993/).length).toBeGreaterThan(0);
  expect(screen.getByText(/está repetida na linha 1/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('JSON'), { target: { value: '{' } });
  expect(screen.getAllByText(/inválido na linha 1, coluna 2/).length).toBeGreaterThan(0);
  const input = document.getElementById('json-file');
  if (!(input instanceof HTMLInputElement)) throw new TypeError('file input');
  const file = new File(['{"kept":true}'], 'notes.json');
  Object.defineProperty(file, 'size', { value: JSON_MAX_CHARS + 1 });
  fireEvent.change(input, { target: { files: [file] } });
  expect(await screen.findByText(/maior que 1000000/)).toBeTruthy();
  const editor = screen.getByLabelText('JSON');
  if (!(editor instanceof HTMLTextAreaElement)) throw new TypeError('editor');
  expect(editor.value).toBe('{');
});

it('starts a download without storing the text, and a later edit is unsaved again', () => {
  const sentinel = 'synthetic-toolbox-sentinel';
  const fetchSpy = vi.fn<() => Promise<Response>>(async () => new Response('{}'));
  vi.stubGlobal('fetch', fetchSpy);
  render(
    <MemoryRouter>
      <JsonTool services={[]} />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText('JSON'), {
    target: { value: `{"name":"${sentinel}"}` },
  });
  expect(isToolDirty()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Baixar' }));
  expect(isToolDirty()).toBe(false);
  expect(window.location.href).not.toContain(sentinel);
  for (let index = 0; index < localStorage.length; index += 1) {
    expect(localStorage.getItem(localStorage.key(index) ?? '') ?? '').not.toContain(sentinel);
  }
  expect(JSON.stringify(fetchSpy.mock.calls)).not.toContain(sentinel);
  fireEvent.change(screen.getByLabelText('JSON'), { target: { value: '{' } });
  expect(isToolDirty()).toBe(true);
});
