import net from 'node:net';
import type { DatabaseCheckType } from '@homora/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authorizeDestination } from './network-policy.js';
import { databaseHandshake, readAnswer } from './database-handshakes.js';
import { checkService } from './check-service.js';

// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('./network-policy.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./network-policy.js')>()),
  authorizeDestination: vi.fn<(typeof import('./network-policy.js'))['authorizeDestination']>(),
}));

/** A fake server that answers the first bytes it receives (or the connection, for MySQL). */
async function fakeServer(
  onConnect: (socket: net.Socket, received: Promise<Buffer>) => void,
): Promise<{ port: number; close: () => void }> {
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('error', () => {});
    const received = new Promise<Buffer>((resolve) => {
      socket.once('data', resolve);
    });
    onConnect(socket, received);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    port: (server.address() as net.AddressInfo).port,
    close: () => {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}

/** Answers the first bytes received, and records them for the test to read. */
const replyWith =
  (bytes: Buffer | string, seen: Buffer[] = []) =>
  (socket: net.Socket, received: Promise<Buffer>) => {
    void received.then((request) => seen.push(request) && socket.write(bytes));
  };
const greetWith = (bytes: Buffer) => (socket: net.Socket) => socket.write(bytes);
/** MySQL packet: 3-byte little-endian length, sequence 0, payload. */
const mysqlPacket = (payload: Buffer) =>
  Buffer.concat([Buffer.from([payload.length, 0, 0, 0]), payload]);

const servers: { close: () => void }[] = [];
const serve = async (onConnect: Parameters<typeof fakeServer>[0]) => {
  const server = await fakeServer(onConnect);
  servers.push(server);
  return server.port;
};
const authorize = () =>
  vi
    .mocked(authorizeDestination)
    .mockImplementation((destination) =>
      Promise.resolve({ url: new URL(destination), address: { address: '127.0.0.1', family: 4 } }),
    );
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
  vi.clearAllMocks();
});

describe('database handshakes', () => {
  it('postgres: sends an SSLRequest and accepts S or N', async () => {
    const seen: Buffer[] = [];
    const port = await serve(replyWith('S', seen));
    expect((await databaseHandshake('postgres', '127.0.0.1', port)).answer).toBe('ready');
    expect(seen[0]).toEqual(Buffer.from([0, 0, 0, 8, 0x04, 0xd2, 0x16, 0x2f]));
    const refusesTls = await serve(replyWith('N'));
    expect((await databaseHandshake('postgres', '127.0.0.1', refusesTls)).answer).toBe('ready');
  });

  it('mysql: reads the greeting, and an error packet still proves the server answers', async () => {
    const greeting = mysqlPacket(Buffer.concat([Buffer.from([10]), Buffer.from('8.4.0 rest')]));
    const ready = await serve(greetWith(greeting));
    expect((await databaseHandshake('mysql', '127.0.0.1', ready)).answer).toBe('ready');
    const refused = mysqlPacket(
      Buffer.concat([Buffer.from([0xff, 0x6a, 0x04]), Buffer.from("Host 'x' is not allowed")]),
    );
    const hostRefused = await serve(greetWith(refused));
    expect((await databaseHandshake('mysql', '127.0.0.1', hostRefused)).answer).toBe('protected');
  });

  it('redis: sends PING and accepts PONG or an authentication error', async () => {
    const seen: Buffer[] = [];
    const ready = await serve(replyWith('+PONG\r\n', seen));
    expect((await databaseHandshake('redis', '127.0.0.1', ready)).answer).toBe('ready');
    expect(seen[0]?.toString()).toBe('PING\r\n');
    const noAuth = await serve(replyWith('-NOAUTH Authentication required.\r\n'));
    expect((await databaseHandshake('redis', '127.0.0.1', noAuth)).answer).toBe('protected');
    const noPerm = await serve(replyWith("-NOPERM this user has no permissions to run 'ping'\r\n"));
    expect((await databaseHandshake('redis', '127.0.0.1', noPerm)).answer).toBe('protected');
  });
});

describe('database handshakes that fail', () => {
  it.each<DatabaseCheckType>(['postgres', 'mysql', 'redis'])(
    '%s: garbage is unexpected, a closed or silent connection fails',
    async (type) => {
      const garbage = await serve((socket) => socket.write('HTTP/1.1 400 Bad Request\r\n\r\n'));
      expect((await databaseHandshake(type, '127.0.0.1', garbage)).answer).toBe('unexpected');
      const closes = await serve((socket) => socket.end());
      await expect(databaseHandshake(type, '127.0.0.1', closes)).rejects.toThrow(
        'Connection closed.',
      );
      const silent = await serve(() => {});
      await expect(databaseHandshake(type, '127.0.0.1', silent, 100)).rejects.toThrow(
        'Timeout exceeded.',
      );
    },
  );

  it('gives up on an answer that never ends', async () => {
    const endless = await serve((socket) => socket.write('+'.repeat(600)));
    expect((await databaseHandshake('redis', '127.0.0.1', endless)).answer).toBe('unexpected');
  });

  it('waits for a whole first answer before deciding', () => {
    expect(readAnswer('postgres', Buffer.alloc(0))).toBeUndefined();
    expect(readAnswer('mysql', Buffer.from([10, 0, 0]))).toBeUndefined();
    expect(readAnswer('redis', Buffer.from('+PO'))).toBeUndefined();
    expect(readAnswer('redis', Buffer.from('-ERR unknown command\r\n'))).toBe('unexpected');
    expect(readAnswer('redis', Buffer.from('-NOAUTHX\r\n'))).toBe('unexpected');
    expect(readAnswer('mysql', Buffer.from([0, 0, 0, 0, 10]))).toBe('unexpected');
  });
});

describe('database checks', () => {
  it('reach the host and port through the destination policy, like TCP', async () => {
    authorize();
    const port = await serve(replyWith('-NOAUTH Authentication required.\r\n'));
    const result = await checkService(`redis://cache.lan:${port}`, true, 'redis');
    expect(result).toMatchObject({
      httpStatus: null,
      outcome: { status: 'available', reason: 'login-required' },
    });
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(authorizeDestination).toHaveBeenCalledWith(`http://cache.lan:${port}/`, {
      origins: [`http://cache.lan:${port}`],
      allowPrivate: true,
    });
  });

  it('report a healthy answer as reachable and anything else as unexpected', async () => {
    authorize();
    const healthy = await serve(replyWith('N'));
    expect((await checkService(`postgres://db.lan:${healthy}`, true, 'postgres')).outcome).toEqual({
      status: 'available',
      reason: 'reachable',
    });
    const garbage = await serve(replyWith('nope'));
    expect((await checkService(`postgres://db.lan:${garbage}`, true, 'postgres')).outcome).toEqual({
      status: 'unavailable',
      reason: 'unexpected-status',
    });
  });
});

describe('database checks and the destination policy', () => {
  it('use the default port of the protocol', async () => {
    vi.mocked(authorizeDestination).mockRejectedValue(new Error('stop'));
    await expect(checkService('mysql://db.lan', true, 'mysql')).rejects.toThrow('stop');
    expect(authorizeDestination).toHaveBeenCalledWith('http://db.lan:3306/', {
      origins: ['http://db.lan:3306'],
      allowPrivate: true,
    });
  });

  it('never connect to a destination the policy refuses', async () => {
    let connections = 0;
    const port = await serve((socket) => {
      connections += 1;
      socket.write('S');
    });
    vi.mocked(authorizeDestination).mockRejectedValue(
      Object.assign(new Error('Destination not allowed.'), { code: 'destination-disallowed' }),
    );
    await expect(checkService(`postgres://db.lan:${port}`, false, 'postgres')).rejects.toThrow(
      'Destination not allowed.',
    );
    expect(connections).toBe(0);
  });

  it('refuse an address that is not of their scheme', async () => {
    await expect(checkService('http://db.lan:5432', true, 'postgres')).rejects.toThrow(
      'Invalid database address.',
    );
    expect(authorizeDestination).not.toHaveBeenCalled();
  });
});
