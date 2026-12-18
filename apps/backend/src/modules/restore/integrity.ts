import { Worker } from 'node:worker_threads';

// The whole program of the worker, so that no separate entry file has to survive the build.
const PROGRAM = `
const { parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(workerData);
try {
  parentPort.postMessage(db.prepare('PRAGMA integrity_check').get().integrity_check === 'ok');
} finally {
  db.close();
}
`;

/**
 * Runs `PRAGMA integrity_check` on a database copy outside the event loop: it reads every page, and
 * on a large backup would otherwise stop the server from answering. Any failure to check is a no.
 */
export function passesIntegrityCheck(path: string): Promise<boolean> {
  return new Promise((resolve) => {
    const worker = new Worker(PROGRAM, { eval: true, workerData: path });
    worker.once('message', (ok: unknown) => resolve(ok === true));
    worker.once('error', () => resolve(false));
    // After a message or an error this changes nothing.
    worker.once('exit', () => resolve(false));
  });
}
