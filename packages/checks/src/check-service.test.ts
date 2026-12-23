import net from 'node:net';
import { execFile } from 'node:child_process';
import { afterEach, expect, it, vi } from 'vitest';
import { CERT_WARNING_DAYS, checkService, PingUnavailableError } from './check-service.js';
import { readCertificate, tcpConnect } from './network-checks.js';
import { authorizeDestination } from './network-policy.js';
import { getAuthorizedResponse } from './network-request.js';

// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('./network-request.js', () => ({
  getAuthorizedResponse: vi.fn<typeof getAuthorizedResponse>(),
}));
// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('./network-policy.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./network-policy.js')>()),
  authorizeDestination: vi.fn<typeof authorizeDestination>(),
}));
// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('./network-checks.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./network-checks.js')>()),
  readCertificate: vi.fn<typeof readCertificate>(),
}));
// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('node:child_process', () => ({ execFile: vi.fn<typeof execFile>() }));

const DAY = 86_400_000;
const authorize = (address = '10.0.0.5') =>
  vi.mocked(authorizeDestination).mockImplementation(async (destination) => ({
    url: new URL(destination),
    address: { address, family: 4 },
  }));
afterEach(() => vi.clearAllMocks());
const respond = (body: string, status = 200) =>
  vi.mocked(getAuthorizedResponse).mockResolvedValue({ status, body });
const read = (validTo: number, authorized = true, error: string | null = null) =>
  vi.mocked(readCertificate).mockResolvedValue({ validTo, authorized, error, latencyMs: 30 });

it('keyword: passes when the text is there and fails with content-mismatch when it is not', async () => {
  respond('<p>Status: ALL GOOD</p>');
  expect(await checkService('https://a.test/', false, 'keyword', 'all good')).toMatchObject({
    httpStatus: 200,
  });
  expect(
    (await checkService('https://a.test/', false, 'keyword', 'all good')).outcome,
  ).toBeUndefined();
  respond('<p>Maintenance</p>');
  expect(await checkService('https://a.test/', false, 'keyword', 'all good')).toMatchObject({
    outcome: { status: 'unavailable', reason: 'content-mismatch' },
  });
  expect(getAuthorizedResponse).toHaveBeenLastCalledWith(
    'https://a.test/',
    { origins: ['https://a.test'], allowPrivate: false },
    expect.objectContaining({ maxBodyBytes: 1_000_000 }),
  );
});

it('json: compares the value at the path', async () => {
  respond('{"status":"ok","db":{"up":true}}');
  expect(
    (await checkService('https://a.test/', false, 'json', 'db.up=true')).outcome,
  ).toBeUndefined();
  expect(await checkService('https://a.test/', false, 'json', 'status=down')).toMatchObject({
    outcome: { reason: 'content-mismatch' },
  });
});

it('reads no body without an expectation, and does not judge answers that are not 2xx', async () => {
  respond('', 503);
  expect(await checkService('https://a.test/', false, 'keyword', null)).toEqual({
    httpStatus: 503,
    latencyMs: expect.any(Number),
  });
  expect(getAuthorizedResponse).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.anything(),
    expect.not.objectContaining({ maxBodyBytes: expect.anything() }),
  );
  expect((await checkService('https://a.test/', false, 'keyword', 'x')).outcome).toBeUndefined();
});

it('relaxes TLS checks only for opted-in private destinations and keeps expiry', async () => {
  const now = 1_800_000_000_000;
  const validTo = now - DAY;
  vi.mocked(readCertificate).mockResolvedValue({
    validTo,
    authorized: false,
    error: 'CERT_HAS_EXPIRED',
    latencyMs: 1,
  });
  authorize();
  expect(
    await checkService('https://nas.lan/', true, 'tls', null, () => now, { insecureTls: true }),
  ).toMatchObject({ outcome: { status: 'available' }, certExpiresAt: validTo });
  authorize('8.8.8.8');
  expect(
    await checkService('https://nas.lan/', true, 'tls', null, () => now, { insecureTls: true }),
  ).toMatchObject({
    outcome: { status: 'unavailable', reason: 'cert-expired' },
    certExpiresAt: validTo,
  });
});
it('supplies private trust only for HTTP and for TLS at private addresses', async () => {
  vi.mocked(getAuthorizedResponse).mockResolvedValue({ status: 200, body: '' });
  await checkService('https://nas.lan/', true, 'http', null, Date.now, { ca: 'test-ca' });
  expect(getAuthorizedResponse).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.anything(),
    expect.objectContaining({ privateCa: 'test-ca' }),
  );
  authorize();
  vi.mocked(readCertificate).mockResolvedValue({
    validTo: Date.now() + 90 * DAY,
    authorized: true,
    error: null,
    latencyMs: 1,
  });
  await checkService('https://nas.lan/', true, 'tls', null, Date.now, { ca: 'test-ca' });
  expect(readCertificate).toHaveBeenLastCalledWith(
    '10.0.0.5',
    'nas.lan',
    443,
    undefined,
    'test-ca',
  );
  authorize('8.8.8.8');
  await checkService('https://nas.lan/', true, 'tls', null, Date.now, { ca: 'test-ca' });
  expect(readCertificate).toHaveBeenLastCalledWith('8.8.8.8', 'nas.lan', 443);
});
it('tcp: connects to the port of the URL through the destination policy', async () => {
  const server = net.createServer((socket) => socket.end());
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address() as net.AddressInfo;
  authorize('127.0.0.1');
  try {
    const result = await checkService(`http://nas.lan:${port}/`, true, 'tcp');
    expect(result).toMatchObject({ httpStatus: null });
    expect(authorizeDestination).toHaveBeenCalledWith(`http://nas.lan:${port}/`, {
      origins: [`http://nas.lan:${port}`],
      allowPrivate: true,
    });
  } finally {
    server.close();
  }
  await expect(tcpConnect('127.0.0.1', port, 500)).rejects.toThrow('Connection failed.');
});

it('dns: succeeds when the name resolves and fails when the policy lookup does', async () => {
  authorize();
  expect(await checkService('https://nas.lan/', false, 'dns')).toMatchObject({
    httpStatus: null,
  });
  vi.mocked(authorizeDestination).mockRejectedValue(new Error('not found'));
  await expect(checkService('https://nas.lan/', false, 'dns')).rejects.toThrow('not found');
});

it('tls: separates valid, expiring, expired and untrusted certificates', async () => {
  authorize();
  const now = 1_800_000_000_000;
  read(now + 60 * DAY);
  expect(await checkService('https://nas.lan/', false, 'tls', null, () => now)).toMatchObject({
    outcome: { status: 'available', reason: 'reachable' },
    certExpiresAt: now + 60 * DAY,
  });
  read(now + (CERT_WARNING_DAYS - 1) * DAY);
  expect((await checkService('https://nas.lan/', false, 'tls', null, () => now)).outcome).toEqual({
    status: 'available',
    reason: 'cert-expiring',
  });
  read(now - DAY, false, 'CERT_HAS_EXPIRED');
  expect((await checkService('https://nas.lan/', false, 'tls', null, () => now)).outcome).toEqual({
    status: 'unavailable',
    reason: 'cert-expired',
  });
  read(now + 90 * DAY, false, 'DEPTH_ZERO_SELF_SIGNED_CERT');
  expect((await checkService('https://nas.lan/', false, 'tls', null, () => now)).outcome).toEqual({
    status: 'unavailable',
    reason: 'cert-invalid',
  });
  expect(readCertificate).toHaveBeenCalledWith('10.0.0.5', 'nas.lan', 443);
});

it('denies by default and explicitly allows private while keeping standard policy', async () => {
  vi.mocked(getAuthorizedResponse).mockResolvedValue({ status: 204, body: '' });
  expect(await checkService('https://public.example/status')).toMatchObject({ httpStatus: 204 });
  expect(getAuthorizedResponse).toHaveBeenCalledWith(
    'https://public.example/status',
    {
      origins: ['https://public.example'],
      allowPrivate: false,
    },
    { timeoutMs: 8000, reportRedirect: true },
  );
  expect(await checkService('http://192.168.1.20:8096/health', true)).toMatchObject({
    httpStatus: 204,
  });
  expect(getAuthorizedResponse).toHaveBeenLastCalledWith(
    'http://192.168.1.20:8096/health',
    { origins: ['http://192.168.1.20:8096'], allowPrivate: true },
    { timeoutMs: 8000, reportRedirect: true },
  );
});

it('executes ping only on authorized IP, without shell, and parses latency', async () => {
  vi.mocked(authorizeDestination).mockResolvedValue({
    url: new URL('http://nas.lan/'),
    address: { address: '192.168.1.7', family: 4 },
  });
  vi.mocked(execFile).mockImplementation(((
    _file: string,
    _args: string[],
    _opts: unknown,
    cb: (e: null, out: string) => void,
  ) => {
    cb(null, '64 bytes from 192.168.1.7: icmp_seq=1 ttl=64 time=3.42 ms');
  }) as never);
  await expect(checkService('http://nas.lan/', true, 'ping')).resolves.toEqual({
    httpStatus: null,
    latencyMs: 3,
  });
  expect(authorizeDestination).toHaveBeenCalledWith('http://nas.lan/', {
    origins: ['http://nas.lan'],
    allowPrivate: true,
  });
  expect(vi.mocked(execFile).mock.calls[0].slice(0, 2)).toEqual([
    'ping',
    ['-4', '-c', '1', '-W', '2', '-n', '192.168.1.7'],
  ]);
  vi.mocked(execFile).mockImplementation(((
    _f: string,
    _a: string[],
    _o: unknown,
    cb: (e: Error) => void,
  ) => {
    cb(Object.assign(new Error('x'), { code: 'ENOENT' }));
  }) as never);
  await expect(checkService('http://nas.lan/', true, 'ping')).rejects.toBeInstanceOf(
    PingUnavailableError,
  );
  vi.mocked(execFile).mockImplementation(((
    _f: string,
    _a: string[],
    _o: unknown,
    cb: (e: Error) => void,
  ) => {
    cb(Object.assign(new Error('x'), { code: 126 }));
  }) as never);
  await expect(checkService('http://nas.lan/', true, 'ping')).rejects.toBeInstanceOf(
    PingUnavailableError,
  );
  vi.mocked(authorizeDestination).mockRejectedValue(new Error('Destination not authorized.'));
  await expect(checkService('http://nas.lan/', false, 'ping')).rejects.toThrow('authorized');
});

const failPing = (code: string | number, stderr = '') =>
  vi.mocked(execFile).mockImplementation(((
    _file: string,
    _args: string[],
    _opts: unknown,
    cb: (e: Error, out: string, err: string) => void,
  ) => {
    cb(Object.assign(new Error('x'), { code }), '', stderr);
  }) as never);

it.each([
  'ping: socktype: SOCK_RAW\nping: socket: Operation not permitted\nping: => missing cap_net_raw+p capability or setuid?\n',
  'ping: socket: Permission denied\n',
])('ping: a refused socket means ping is unavailable, not the host (%s)', async (stderr) => {
  authorize();
  failPing(2, stderr);
  await expect(checkService('http://nas.lan/', true, 'ping')).rejects.toBeInstanceOf(
    PingUnavailableError,
  );
});

it.each([
  [1, ''],
  [1, 'ping: sendmsg: Operation not permitted\n'],
  [2, 'ping: connect: Network is unreachable\n'],
])('ping: exit %i with %j is a host that did not answer', async (code, stderr) => {
  authorize();
  failPing(code, stderr);
  await expect(checkService('http://nas.lan/', true, 'ping')).rejects.toThrow(
    'No response to ping.',
  );
});

it.each(['EPERM', 'EACCES'])(
  'ping: a binary that cannot be started (%s) is unavailable',
  async (code) => {
    authorize();
    vi.mocked(execFile).mockImplementation((() => {
      throw Object.assign(new Error('spawn'), { code });
    }) as never);
    await expect(checkService('http://nas.lan/', true, 'ping')).rejects.toBeInstanceOf(
      PingUnavailableError,
    );
  },
);
