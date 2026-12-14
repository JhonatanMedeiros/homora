// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession } from '../tool-session';
import { YAML_MAX_CHARS } from '../yaml/bounded-yaml';
import ComposeTool from './compose-tool';

afterEach(() => {
  cleanup();
  discardToolSession();
});

it('shows the same names in the diagram and the list, and keeps private text out', async () => {
  render(
    <MemoryRouter>
      <ComposeTool services={[]} />
    </MemoryRouter>,
  );
  expect(screen.getAllByText('web').length).toBeGreaterThan(1);
  expect(screen.getAllByText('db').length).toBeGreaterThan(1);
  expect(screen.getAllByText(/front/).length).toBeGreaterThan(1);
  fireEvent.click(screen.getAllByRole('button', { name: 'web' })[0]!);
  expect(screen.getAllByRole('button', { name: 'web', pressed: true }).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Aumentar zoom' }));
  expect(screen.getByText('Zoom 125%')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Redefinir a vista' }));
  expect(screen.getByText('Zoom 100%')).toBeTruthy();
  const secret = 'synthetic-token-value';
  fireEvent.change(screen.getByLabelText('Arquivo Compose'), {
    target: {
      value: `services:\n  api:\n    environment:\n      API_TOKEN: ${secret}\n    volumes:\n      - /home/user/private:/data\n`,
    },
  });
  expect((await screen.findAllByText('api')).length).toBeGreaterThan(1);
  const output = screen.getByRole('heading', { name: 'Resultado' }).parentElement;
  if (!output) throw new TypeError('output');
  expect(output.textContent).not.toContain(secret);
  expect(output.textContent).not.toContain('/home/user/private');
  const editor = screen.getByLabelText('Arquivo Compose');
  if (!(editor instanceof HTMLTextAreaElement)) throw new TypeError('editor');
  expect(editor.value).toContain(secret);
  const input = document.getElementById('compose-file');
  if (!(input instanceof HTMLInputElement)) throw new TypeError('file input');
  const file = new File(['services: {}\n'], 'stack.yml');
  Object.defineProperty(file, 'size', { value: YAML_MAX_CHARS + 1 });
  fireEvent.change(input, { target: { files: [file] } });
  expect(await screen.findByText(/maior que 1000000/)).toBeTruthy();
  expect(editor.value).toContain(secret);
});
