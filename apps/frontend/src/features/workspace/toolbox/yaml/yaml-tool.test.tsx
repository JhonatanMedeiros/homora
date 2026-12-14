// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession } from '../tool-session';
import { YAML_MAX_CHARS } from './bounded-yaml';
import YamlTool from './yaml-tool';

afterEach(() => {
  cleanup();
  discardToolSession();
});

it('reindents the sample and a failed file leaves the text', async () => {
  render(
    <MemoryRouter>
      <YamlTool services={[]} />
    </MemoryRouter>,
  );
  expect(screen.getAllByText(/nginx:1\.27/).length).toBeGreaterThan(0);
  expect(screen.getByText(/não converte YAML para JSON/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('YAML'), { target: { value: 'a:\n\tb: 1\n' } });
  expect(screen.getAllByText(/inválido na linha 2, coluna 1/).length).toBeGreaterThan(0);
  const input = document.getElementById('yaml-file');
  if (!(input instanceof HTMLInputElement)) throw new TypeError('file input');
  const file = new File(['name: web\n'], 'notes.yaml');
  Object.defineProperty(file, 'size', { value: YAML_MAX_CHARS + 1 });
  fireEvent.change(input, { target: { files: [file] } });
  expect(await screen.findByText(/maior que 1000000/)).toBeTruthy();
  const editor = screen.getByLabelText('YAML');
  if (!(editor instanceof HTMLTextAreaElement)) throw new TypeError('editor');
  expect(editor.value).toBe('a:\n\tb: 1\n');
});
