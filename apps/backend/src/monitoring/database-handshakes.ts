import net from 'node:net';
import type { DatabaseCheckType } from '@homora/shared';

const TIMEOUT_MS = 5000;
/** The first answer of each protocol is short; anything longer is not the expected server. */
const READ_LIMIT = 512;

/**
 * What the first answer says. `protected` is a server that answered in its own protocol but
 * refuses this client before any login, which still proves it is alive.
 */
export type HandshakeAnswer = 'ready' | 'protected' | 'unexpected';

/** PostgreSQL `SSLRequest`: length 8, then the code 80877103. */
const SSL_REQUEST = Buffer.from([0, 0, 0, 8, 0x04, 0xd2, 0x16, 0x2f]);

/** The bytes sent on connect; MySQL speaks first, so it needs none. */
const GREETING: Record<DatabaseCheckType, Buffer | null> = {
  postgres: SSL_REQUEST,
  mysql: null,
  redis: Buffer.from('PING\r\n'),
};

/**
 * Reads the answer received so far; undefined means it needs more bytes. Raw bytes never leave
 * this function: only the classification does.
 */
export function readAnswer(type: DatabaseCheckType, data: Buffer): HandshakeAnswer | undefined {
  if (type === 'postgres') {
    if (data.length === 0) return undefined;
    // `S` accepts TLS, `N` refuses it: both are a PostgreSQL server answering.
    return data[0] === 0x53 || data[0] === 0x4e ? 'ready' : 'unexpected';
  }
  if (type === 'mysql') {
    // A packet is a 3-byte length, a sequence number, then the payload.
    if (data.length < 5) return undefined;
    if (data.readUIntLE(0, 3) === 0 || data[3] !== 0) return 'unexpected';
    // Protocol 10 is the initial handshake; 0xFF is an error such as "host is not allowed".
    return data[4] === 0x0a ? 'ready' : data[4] === 0xff ? 'protected' : 'unexpected';
  }
  const end = data.indexOf('\r\n');
  if (end === -1) return undefined;
  const line = data.subarray(0, end).toString('latin1');
  if (line === '+PONG') return 'ready';
  return /^-(?:NOAUTH|NOPERM)\b/u.test(line) ? 'protected' : 'unexpected';
}

/**
 * Opens the protocol's first exchange with an already authorized address and closes the
 * connection: it never logs in nor runs a query. Resolves with the answer and the time it took;
 * a refused, closed or silent connection rejects.
 */
export function databaseHandshake(
  type: DatabaseCheckType,
  address: string,
  port: number,
  timeoutMs = TIMEOUT_MS,
): Promise<{ answer: HandshakeAnswer; latencyMs: number }> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const socket = net.connect({ host: address, port });
    let received = Buffer.alloc(0);
    let settled = false;
    const finish = (error: Error | null, answer?: HandshakeAnswer) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      if (error || !answer) reject(error ?? new Error('Connection closed.'));
      else resolve({ answer, latencyMs: Date.now() - startedAt });
    };
    // One deadline for the whole exchange, so a server that trickles bytes cannot hold it open.
    const timer = setTimeout(() => finish(new Error('Timeout exceeded.')), timeoutMs);
    socket.once('connect', () => {
      const greeting = GREETING[type];
      if (greeting) socket.write(greeting);
    });
    socket.on('data', (chunk: Buffer) => {
      received = Buffer.concat([received, chunk]).subarray(0, READ_LIMIT);
      const answer = readAnswer(type, received);
      if (answer) finish(null, answer);
      else if (received.length >= READ_LIMIT) finish(null, 'unexpected');
    });
    socket.once('end', () => finish(new Error('Connection closed.')));
    socket.once('close', () => finish(new Error('Connection closed.')));
    socket.once('error', (error: NodeJS.ErrnoException) =>
      finish(Object.assign(new Error('Connection failed.'), { code: error.code })),
    );
  });
}
