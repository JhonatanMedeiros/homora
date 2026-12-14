// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession } from '../tool-session';
import { JSON_MAX_CHARS } from './json';
import JsonTool from './json-tool';

afterEach(() => {
  cleanup();
  discardToolSession();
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
