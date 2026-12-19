import { createServer } from 'node:net';

/** Below Linux's ephemeral range (32768 up), which outgoing connections and `listen(0)` draw from. */
const FIRST_PORT = 20_000;
export const PORTS_PER_WORKER = 500;

// A random start keeps two runs on one machine (another worktree's) from walking the same ports.
let next = Math.floor(Math.random() * PORTS_PER_WORKER);

const canListen = (port: number) =>
  new Promise<boolean>((resolve) => {
    const server = createServer();
    server.on('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
  });

/**
 * A port for a container to publish. It is only bound later, by `docker run`, so each parallel
 * worker takes from a slice of its own: no other worker can be handed the same one in between.
 */
export async function freePort(
  worker = Number(process.env.TEST_PARALLEL_INDEX ?? 0),
  attempts = PORTS_PER_WORKER,
): Promise<number> {
  if (attempts === 0) throw new Error(`No free port in the slice of worker ${worker}.`);
  const port = FIRST_PORT + worker * PORTS_PER_WORKER + (next++ % PORTS_PER_WORKER);
  return (await canListen(port)) ? port : freePort(worker, attempts - 1);
}
