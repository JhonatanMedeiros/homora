// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession, isToolDirty } from '../tool-session';
import CidrTool from './cidr-tool';

afterEach(() => {
  cleanup();
  discardToolSession();
  vi.unstubAllGlobals();
});

function renderTool() {
  return render(
    <MemoryRouter>
      <CidrTool services={[]} />
    </MemoryRouter>,
  );
}

it('shows the example range and explains a bad prefix without leaving the page', () => {
  renderTool();
  expect(screen.getByText('64')).toBeTruthy();
  expect(screen.getByText('192.0.2.127 está dentro desta rede.')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Rede'), { target: { value: '192.0.2.1/33' } });
  expect(
    screen.getAllByText(
      'Esse comprimento de prefixo está fora do intervalo desta família de endereços.',
    ),
  ).toHaveLength(2);
  expect(screen.queryByText('64')).toBeNull();
});

it('copies the current range and then treats the revision as saved', async () => {
  const writeText = vi.fn<() => Promise<unknown>>(async () => {});
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  renderTool();
  fireEvent.change(screen.getByLabelText('Rede'), { target: { value: '192.0.2.0/31' } });
  expect(isToolDirty()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Copiar resultado' }));
  expect(await screen.findByRole('button', { name: 'Copiado' })).toBeTruthy();
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Quantidade de endereços: 2'));
  expect(writeText).toHaveBeenCalledWith(
    expect.stringContaining('Este prefixo não tem endereço de broadcast.'),
  );
  expect(isToolDirty()).toBe(false);
});

it('keeps the edit when the clipboard refuses the result', async () => {
  vi.stubGlobal('navigator', {
    ...navigator,
    clipboard: {
      writeText: () => Promise.reject(new Error('denied')),
    },
  });
  renderTool();
  fireEvent.change(screen.getByLabelText('Rede'), { target: { value: '192.0.2.0/31' } });
  fireEvent.click(screen.getByRole('button', { name: 'Copiar resultado' }));
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Não foi possível copiar. O resultado continua na página.',
  );
  expect(isToolDirty()).toBe(true);
});
