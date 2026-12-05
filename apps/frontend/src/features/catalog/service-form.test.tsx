// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ServiceInput } from '@homora/shared';
import { ServiceForm } from './service-form';
import { emptyService } from '@/lib/services';

afterEach(cleanup);

const openSection = (name: string) =>
  fireEvent.mouseDown(screen.getByRole('tab', { name: new RegExp(name) }), { button: 0 });
const tab = (name: RegExp) => screen.getByRole('tab', { name }).textContent;

function setup(value: ServiceInput = emptyService) {
  const onChange = vi.fn<() => void>();
  render(
    <ServiceForm
      editing={false}
      value={value}
      categories={[]}
      error=""
      saving={false}
      nameRef={null}
      isPublic={false}
      onPublicChange={() => {}}
      onChange={onChange}
      onSubmit={(event) => event.preventDefault()}
      onCancel={() => {}}
    />,
  );
  return onChange;
}

it('requires private network access before allowing the TLS exception', () => {
  setup();
  openSection('Acesso');
  const insecure = screen.getByRole('checkbox', {
    name: 'Ignorar validação TLS para este serviço',
  });
  expect(insecure.hasAttribute('disabled')).toBe(true);
  cleanup();
  const onChange = setup({ ...emptyService, allowPrivate: true });
  openSection('Acesso');
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Ignorar validação TLS para este serviço' }),
  );
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({ allowPrivate: true, checkInsecure: true }),
  );
});

it('allows selecting ping and interval, restoring default when empty', async () => {
  const onChange = setup();
  openSection('Monitoramento');
  const method = screen.getByRole('radiogroup', { name: 'Método de verificação' });
  expect(
    within(method)
      .getByRole('radio', { name: /HTTP\(S\)/ })
      .getAttribute('aria-checked'),
  ).toBe('true');
  fireEvent.click(within(method).getByRole('radio', { name: /Ping/ }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ checkType: 'ping' }));

  const interval = screen.getByLabelText('Verificar a cada (segundos)') as HTMLInputElement;
  expect(interval.min).toBe('30');
  expect(interval.max).toBe('3600');
  fireEvent.change(interval, { target: { value: '120' } });
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ checkInterval: 120 }));
});

it('warns that ping proves host reachability, not service health', () => {
  setup({ ...emptyService, checkType: 'ping', checkInterval: 45 });
  openSection('Monitoramento');
  expect(screen.getByText(/não diz nada sobre o serviço/)).toBeTruthy();
  expect((screen.getByLabelText('Verificar a cada (segundos)') as HTMLInputElement).value).toBe(
    '45',
  );
});

it('keeps the essentials on top and opens the appearance section first', () => {
  setup();
  expect(screen.getByLabelText('Nome')).toBeTruthy();
  expect(screen.getByLabelText('URL')).toBeTruthy();
  expect(screen.getByLabelText('Categoria')).toBeTruthy();
  expect(screen.getByRole('tab', { name: /Aparência/ }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('tab', { name: /Monitoramento/ }).getAttribute('aria-selected')).toBe(
    'false',
  );
});

it('summarises each section in one line, even while it is closed', () => {
  setup({
    ...emptyService,
    description: 'Filmes',
    icon: 'brand:jellyfin',
    checkType: 'tcp',
    checkInterval: 45,
    allowPrivate: true,
  });
  expect(tab(/Aparência/)).toContain('descrição · ícone');
  expect(tab(/Monitoramento/)).toContain('TCP · a cada 45 s');
  expect(tab(/Acesso/)).toContain('rede privada');
  cleanup();
  setup();
  expect(screen.getByRole('tab', { name: /Aparência/ }).textContent).toContain(
    'Nada além do básico',
  );
  // Without host or dependency data there is nothing to show under Connections.
  expect(screen.queryByRole('tab', { name: /Conexões/ })).toBeNull();
});

it('opens the section of a field that fails validation, so the message can be seen', () => {
  setup({ ...emptyService, checkType: 'keyword', checkMatch: null });
  expect(screen.getByRole('tab', { name: /Aparência/ }).getAttribute('aria-selected')).toBe('true');
  const match = screen.getByLabelText('Texto que deve estar na página');
  fireEvent.invalid(match);
  expect(screen.getByRole('tab', { name: /Monitoramento/ }).getAttribute('aria-selected')).toBe(
    'true',
  );
});

it('moves to the icon field from the icon tile', () => {
  setup({ ...emptyService, name: 'Jellyfin' });
  openSection('Acesso');
  fireEvent.click(screen.getByRole('button', { name: 'Trocar ícone' }));
  expect(screen.getByRole('tab', { name: /Aparência/ }).getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(document.querySelector('#service-icon'));
});

it('shows only the fields a check type uses and clears the ones it does not', () => {
  const onChange = setup({
    ...emptyService,
    checkType: 'http',
    checkPath: '/health',
    expectedStatus: '200',
  });
  openSection('Monitoramento');
  expect(screen.getByLabelText(/Caminho de verificação/)).toBeTruthy();
  expect(screen.queryByLabelText('Texto que deve estar na página')).toBeNull();
  const group = screen.getByRole('radiogroup', { name: 'Método de verificação' });
  fireEvent.click(within(group).getByRole('radio', { name: /TCP/ }));
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      checkType: 'tcp',
      checkPath: null,
      expectedStatus: null,
      checkMatch: null,
    }),
  );
  fireEvent.click(within(group).getByRole('radio', { name: /Palavra-chave/ }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ checkType: 'keyword' }));
});

it('asks what a keyword or JSON check looks for, and reads the tiles with the arrow keys', () => {
  const onChange = setup({ ...emptyService, checkType: 'json', checkMatch: 'status=ok' });
  openSection('Monitoramento');
  const match = screen.getByLabelText('Valor JSON esperado') as HTMLInputElement;
  expect(match.required).toBe(true);
  expect(match.value).toBe('status=ok');
  fireEvent.change(match, { target: { value: 'data.up=true' } });
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ checkMatch: 'data.up=true' }),
  );
  const group = screen.getByRole('radiogroup', { name: 'Método de verificação' });
  fireEvent.keyDown(group, { key: 'ArrowRight' });
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ checkType: 'postgres' }));
});

it('asks a database check for an address in its own scheme', () => {
  const onChange = setup({
    ...emptyService,
    url: 'https://pgadmin.lan/browser',
    checkType: 'http',
    checkPath: '/health',
  });
  openSection('Monitoramento');
  const group = screen.getByRole('radiogroup', { name: 'Método de verificação' });
  fireEvent.click(within(group).getByRole('radio', { name: /PostgreSQL/u }));
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      checkType: 'postgres',
      checkUrl: 'postgres://pgadmin.lan:5432',
      checkPath: null,
      expectedStatus: null,
    }),
  );
  cleanup();
  const next = setup({
    ...emptyService,
    checkType: 'redis',
    checkUrl: 'redis://cache.lan:6379',
  });
  openSection('Monitoramento');
  const address = screen.getByLabelText('Endereço do banco de dados') as HTMLInputElement;
  expect(address.required).toBe(true);
  expect(address.pattern).toContain('redis://');
  expect(screen.queryByLabelText(/Caminho de verificação/u)).toBeNull();
  expect(
    screen.getByText('Use redis://host[:porta], sem usuário, senha nem nome do banco.'),
  ).toBeTruthy();
  // Leaving the database check drops the address an HTTP check could not use.
  fireEvent.click(
    within(screen.getByRole('radiogroup', { name: 'Método de verificação' })).getByRole('radio', {
      name: /HTTP\(S\)/u,
    }),
  );
  expect(next).toHaveBeenLastCalledWith(
    expect.objectContaining({ checkType: 'http', checkUrl: null }),
  );
});

it('chooses how the service opens, defaulting to a new tab', () => {
  const onChange = setup();
  expect(screen.getByRole('radio', { name: 'Nova aba' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(screen.getByRole('radio', { name: 'Mesma aba' }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ openTarget: 'same-tab' }));
});

it('completes an address typed without a scheme before saving', () => {
  const onChange = setup({ ...emptyService, name: 'NAS', url: 'nas.invalid:5000' });
  fireEvent.blur(document.querySelector<HTMLElement>('#service-url')!);
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({ url: 'http://nas.invalid:5000' }),
  );
});

it('explains an unusable address on the field and does not submit', () => {
  const onSubmit = vi.fn<() => void>();
  const { container } = render(
    <ServiceForm
      editing={false}
      value={{ ...emptyService, name: 'NAS', url: 'not an address' }}
      categories={[]}
      error=""
      saving={false}
      nameRef={null}
      isPublic={false}
      onPublicChange={() => {}}
      onChange={() => {}}
      onSubmit={onSubmit}
      onCancel={() => {}}
    />,
  );
  fireEvent.submit(container.querySelector('form')!);
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toContain('http://');
});

it('warns, without blocking, about an address already on the dashboard', () => {
  render(
    <ServiceForm
      editing={false}
      value={{ ...emptyService, url: 'nas.invalid' }}
      others={[{ name: 'Storage', url: 'http://nas.invalid/' }]}
      categories={[]}
      error=""
      saving={false}
      nameRef={null}
      isPublic={false}
      onPublicChange={() => {}}
      onChange={() => {}}
      onSubmit={() => {}}
      onCancel={() => {}}
    />,
  );
  expect(screen.getByText(/Storage já usa este endereço/)).toBeTruthy();
});
