import type { DatabaseSync } from 'node:sqlite';
import { deliverCapacityCycle, type SendCapacity } from './delivery-cycle.js';

/** A transition is persisted before delivery. Webhooks can deduplicate the stable event id. */
export function createCapacityDeliveryWorker(
  sqlite: DatabaseSync,
  send: SendCapacity,
  clock: () => number = Date.now,
) {
  let running: Promise<void> | undefined;
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  function tick() {
    if (stopped) return Promise.resolve();
    if (!running)
      running = deliverCapacityCycle({ sqlite, send, clock, stopped: () => stopped }).finally(
        () => {
          running = undefined;
        },
      );
    return running;
  }
  function start(onError: () => void) {
    if (timer) return;
    stopped = false;
    const poll = () => void tick().catch(onError);
    timer = setInterval(poll, 60_000);
    timer.unref();
    poll();
  }
  async function stop() {
    stopped = true;
    if (timer) clearInterval(timer);
    timer = undefined;
    await running;
  }
  return { tick, start, stop };
}
