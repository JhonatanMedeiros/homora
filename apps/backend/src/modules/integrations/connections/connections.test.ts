import { mkdtempSync, readFileSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';
import { expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { MikroTikError } from '../../../../../../packages/integrations/src/integrations/mikrotik/backend.js';
import { OmadaError } from '../../../../../../packages/integrations/src/integrations/omada/backend.js';
import { OpenWrtError } from '../../../../../../packages/integrations/src/integrations/openwrt/backend.js';
import { createTestSession } from '../../../test-support/test-auth.js';
import { createVault } from '../../../core/vault.js';
import { createApp } from '../../../app.js';

it('protects credentials of multiple integrations and preserves associations', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-connections-'));
  const path = join(dir, 'db.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = createTestSession();
  const headers = { origin: 'http://localhost:5173', cookie };
  const app = createApp(db.db, 5173, auth, createVault(path));
  try {
    expect((await app.inject({ method: 'GET', url: '/api/connections' })).statusCode).toBe(401);
    const first = await app.inject({
      method: 'POST',
      url: '/api/connections',
      headers,
      payload: {
        type: 'home-assistant',
        name: 'Casa',
        url: 'https://hass.example',
        entityId: 'sensor.temperatura',
        secret: 'fake-test-token-123',
        ca: rootCertificates[0],
        allowPrivate: true,
      },
    });
    expect(first.statusCode).toBe(201);
    expect(first.json()).toMatchObject({ hasSecret: true, hasCa: true, allowPrivate: true });
    expect(first.body).not.toContain('fake-test-token-123');
    expect(first.body).not.toContain('BEGIN CERTIFICATE');
    const id = first.json().id;
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/connections/${id}/data?refresh=invalid`,
          headers: { cookie },
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/connections/not-an-id/data',
          headers: { cookie },
        })
      ).statusCode,
    ).toBe(404);
    const second = await app.inject({
      method: 'POST',
      url: '/api/connections',
      headers,
      payload: {
        type: 'adguard-home',
        name: 'DNS',
        url: 'https://dns.example',
        username: 'usuario',
        secret: 'outro-fake-segredo',
      },
    });
    expect(second.statusCode).toBe(201);
    const list = await app.inject({ method: 'GET', url: '/api/connections', headers: { cookie } });
    expect(list.json()).toHaveLength(2);
    expect(list.body).not.toContain('fake-test-token-123');
    expect(readFileSync(path).includes('fake-test-token-123')).toBe(false);
    const changed = await app.inject({
      method: 'PUT',
      url: `/api/connections/${id}`,
      headers,
      payload: { url: 'https://outro.example' },
    });
    expect(changed.statusCode).toBe(400);
    expect(changed.json().code).toBe('secret-required');
    expect(
      (
        await app.inject({
          method: 'PUT',
          url: `/api/connections/${id}`,
          headers,
          payload: { name: 'Casa nova', removeCa: true },
        })
      ).json(),
    ).toMatchObject({ hasSecret: true, hasCa: false });
    const widget = await app.inject({
      method: 'POST',
      url: '/api/widgets',
      headers,
      payload: { integrationId: id, name: 'Temperatura' },
    });
    expect(widget.statusCode).toBe(201);
    const secondWidget = await app.inject({
      method: 'POST',
      url: '/api/widgets',
      headers,
      payload: { integrationId: id, name: 'Clima sala' },
    });
    expect(secondWidget.statusCode).toBe(201);
    expect((await app.inject({ method: 'GET', url: '/api/widgets', headers })).json()).toHaveLength(
      2,
    );
    expect(
      (await app.inject({ method: 'DELETE', url: `/api/connections/${id}`, headers })).statusCode,
    ).toBe(409);
    expect(
      (await app.inject({ method: 'DELETE', url: `/api/widgets/${widget.json().id}`, headers }))
        .statusCode,
    ).toBe(200);
    expect(
      (await app.inject({ method: 'DELETE', url: `/api/widgets/${widget.json().id}`, headers }))
        .statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: 'DELETE', url: `/api/connections/${id}`, headers })).statusCode,
    ).toBe(409);
    expect(
      (
        await app.inject({
          method: 'DELETE',
          url: `/api/widgets/${secondWidget.json().id}`,
          headers,
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (await app.inject({ method: 'DELETE', url: `/api/connections/${id}`, headers })).statusCode,
    ).toBe(200);
    unlinkSync(`${path}.key`);
    const lost = await app.inject({
      method: 'POST',
      url: '/api/connections',
      headers,
      payload: {
        type: 'home-assistant',
        name: 'Nova',
        url: 'https://outra.example',
        entityId: 'sensor.x',
        secret: 'outra-chave',
      },
    });
    expect(lost.statusCode).toBe(400);
    expect(
      (await app.inject({ method: 'GET', url: '/api/connections', headers: { cookie } })).json(),
    ).toHaveLength(1);
  } finally {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('records the result of an explicit test as a short reason and clears it when edited', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-connections-'));
  const path = join(dir, 'db.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = createTestSession();
  const headers = { origin: 'http://localhost:5173', cookie };
  const app = createApp(db.db, 5173, auth, createVault(path));
  try {
    const created = await app.inject({
      method: 'POST',
      url: '/api/connections',
      headers,
      payload: {
        type: 'home-assistant',
        name: 'Casa',
        url: 'https://hass.example',
        entityId: 'sensor.temperatura',
        secret: 'fake-test-token-123',
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().lastTest).toBeNull();
    const id = created.json().id;
    const before = Date.now();
    const failed = await app.inject({
      method: 'POST',
      url: `/api/connections/${id}/test`,
      headers,
    });
    expect(failed.statusCode).toBe(502);
    const listed = await app.inject({
      method: 'GET',
      url: '/api/connections',
      headers: { cookie },
    });
    const [item] = listed.json();
    expect(item.lastTest.at).toBeGreaterThanOrEqual(before);
    expect(['failed', 'timeout']).toContain(item.lastTest.result);
    expect(listed.body).not.toContain('fake-test-token-123');
    const edited = await app.inject({
      method: 'PUT',
      url: `/api/connections/${id}`,
      headers,
      payload: {
        type: 'home-assistant',
        name: 'Casa 2',
        url: 'https://hass.example',
        entityId: 'sensor.temperatura',
      },
    });
    expect(edited.statusCode).toBe(200);
    expect(edited.json().lastTest).toBeNull();
  } finally {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('classifies test failures without keeping the service message', async () => {
  const { testFailureReason } = await import('./integration-connection-config.js');
  expect(testFailureReason(new MikroTikError('auth'))).toBe('rejected');
  expect(testFailureReason(new MikroTikError('refused'))).toBe('http-error');
  expect(testFailureReason(new MikroTikError('certificate'))).toBe('certificate');
  expect(testFailureReason(new MikroTikError('timeout'))).toBe('timeout');
  expect(testFailureReason(new MikroTikError('oversized'))).toBe('failed');
  expect(testFailureReason(new MikroTikError('unavailable'))).toBe('failed');
  expect(testFailureReason(new OmadaError('auth'))).toBe('rejected');
  expect(testFailureReason(new OmadaError('refused'))).toBe('http-error');
  expect(testFailureReason(new OmadaError('certificate'))).toBe('certificate');
  expect(testFailureReason(new OmadaError('rate-limited'))).toBe('failed');
  expect(testFailureReason(new OmadaError('site'))).toBe('failed');
  expect(testFailureReason(new OmadaError('unavailable'))).toBe('failed');
  expect(testFailureReason(new OpenWrtError('auth'))).toBe('rejected');
  expect(testFailureReason(new OpenWrtError('refused'))).toBe('http-error');
  expect(testFailureReason(new OpenWrtError('certificate'))).toBe('certificate');
  expect(testFailureReason(new OpenWrtError('unsupported'))).toBe('failed');
  expect(testFailureReason(new OpenWrtError('unavailable'))).toBe('failed');
  expect(testFailureReason(new Error('HTTP response 401.'))).toBe('rejected');
  expect(testFailureReason(new Error('HTTP response 403.'))).toBe('rejected');
  expect(testFailureReason(new Error('HTTP response 500.'))).toBe('http-error');
  expect(testFailureReason(new Error('Timeout exceeded.'))).toBe('timeout');
  expect(testFailureReason(new Error('Integration temporarily unavailable.'))).toBe('unavailable');
  expect(testFailureReason(new Error('Invalid JSON response.'))).toBe('invalid-response');
  expect(testFailureReason(new Error('connect ECONNREFUSED 10.0.0.5:8123'))).toBe('failed');
  expect(
    testFailureReason(
      Object.assign(new Error('Destination points to disallowed address.'), {
        code: 'destination-disallowed',
        privateNetwork: true,
      }),
    ),
  ).toBe('private-network');
  expect(
    testFailureReason(
      Object.assign(new Error('Destination points to disallowed address.'), {
        code: 'destination-disallowed',
        privateNetwork: false,
      }),
    ),
  ).toBe('failed');
  expect(testFailureReason('x')).toBe('failed');
});

it('reads a stored connection from before boolean fields existed', async () => {
  const { parseConnectionData } = await import('./integration-connection-config.js');
  expect(
    parseConnectionData({
      publicConfig: JSON.stringify({
        url: 'https://ha.example',
        allowPrivate: true,
        entityId: 'sensor.a',
      }),
    } as never),
  ).toMatchObject({
    url: 'https://ha.example',
    allowPrivate: true,
    entityId: 'sensor.a',
  });
});

it('stores a boolean field only when it is on and keeps text fields', async () => {
  const { mergePublicFields } = await import('./integration-connection-config.js');
  const fields = [
    { key: 'username', kind: 'text', required: true },
    { key: 'slug', kind: 'text', required: false },
    { key: 'readExtra', kind: 'boolean', required: false },
  ];
  expect(mergePublicFields(fields, { username: 'ada' }, undefined)).toEqual({ username: 'ada' });
  expect(mergePublicFields(fields, {}, { username: 'ada', slug: 'home' })).toEqual({
    username: 'ada',
    slug: 'home',
  });
  expect(mergePublicFields(fields, { slug: '' }, { username: 'ada', slug: 'home' })).toEqual({
    username: 'ada',
  });
  expect(mergePublicFields(fields, { readExtra: true }, { username: 'ada' })).toEqual({
    username: 'ada',
    readExtra: true,
  });
  expect(
    mergePublicFields(fields, { readExtra: false }, { username: 'ada', readExtra: true }),
  ).toEqual({ username: 'ada' });
  expect(mergePublicFields(fields, {}, { username: 'ada', readExtra: true })).toEqual({
    username: 'ada',
    readExtra: true,
  });
  expect(mergePublicFields(fields, { readExtra: 'yes' }, { username: 'ada' })).toEqual({
    username: 'ada',
  });
});

it('keeps the stored allowPrivate when an update does not submit it', async () => {
  const { prepareConnection } = await import('./integration-connection-config.js');
  const row = {
    type: 'jellyfin',
    name: 'Media',
    publicConfig: JSON.stringify({ url: 'https://media.example', allowPrivate: true }),
  } as never;
  const result = prepareConnection({ name: 'Media 2' } as never, row, {}, () => ({}));
  expect(result.data.allowPrivate).toBe(true);
  expect(
    prepareConnection({ allowPrivate: false } as never, row, {}, () => ({})).data.allowPrivate,
  ).toBe(false);
});

it('keeps the saved CA when the address changes and the form does not remove it', async () => {
  const { prepareConnection } = await import('./integration-connection-config.js');
  const ca = [
    '-----BEGIN CERTIFICATE-----',
    'MIIBjDCCATOgAwIBAgIUOKUh4MdGCp22nU0xahiK//EOzLUwCgYIKoZIzj0EAwIw',
    'HDEaMBgGA1UEAwwRc3ludGhldGljLXRlc3QtY2EwHhcNMjYxMjI2MTkzODI4WhcN',
    'MzYxMjIzMTkzODI4WjAcMRowGAYDVQQDDBFzeW50aGV0aWMtdGVzdC1jYTBZMBMG',
    'ByqGSM49AgEGCCqGSM49AwEHA0IABMmYOp9/rsl/t+FZY1thWMJ+lMDgPhrQcw8W',
    'sEiBcMF+p5YCK8bVbldGNS+04CItMctglP0CQ+ujzF6p7ebavlejUzBRMB0GA1Ud',
    'DgQWBBSquS3yt8B5ZQxQypG9OORqzTdVIzAfBgNVHSMEGDAWgBSquS3yt8B5ZQxQ',
    'ypG9OORqzTdVIzAPBgNVHRMBAf8EBTADAQH/MAoGCCqGSM49BAMCA0cAMEQCIHp2',
    'SKZmQSaB/DQ9nD148PavxPb1Zmw1nk2oGtsCUkyaAiAn5nvHYT9W0nJcdGLl239g',
    'GETSZkG1+p7ObCEMW5GfWA==',
    '-----END CERTIFICATE-----',
  ].join('\n');
  const row = {
    type: 'mikrotik',
    name: 'Router',
    publicConfig: JSON.stringify({
      url: 'https://router.example',
      allowPrivate: true,
      username: 'monitoring',
    }),
  } as never;
  const result = prepareConnection(
    {
      url: 'https://other.example',
      secret: 'new-secret',
      username: 'monitoring',
    } as never,
    row,
    { secret: 'old-secret', ca },
    () => ({}),
  );
  expect(result.keys.ca).toBe(ca);
  expect(result.keys.secret).toBe('new-secret');
  expect(
    prepareConnection(
      { url: 'https://other.example', secret: 'new-secret', removeCa: true } as never,
      row,
      { secret: 'old-secret', ca },
      () => ({}),
    ).keys.ca,
  ).toBeUndefined();
});
