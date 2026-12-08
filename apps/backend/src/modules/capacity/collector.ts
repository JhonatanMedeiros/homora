import type { DatabaseSync } from 'node:sqlite';
import { collectCapacityCycle } from './collector-cycle.js';

type InventoryReader = (id: number) => Promise<unknown>;

/** One single-flight scheduler for explicitly selected host-inventory series. */
export function createCapacityCollector(
  sqlite: DatabaseSync,
  readInventory: InventoryReader,
  clock: () => number = Date.now,
) {
  const attempted = new Map<string, number>();
  let running = false;
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  async function tick() {
    if (running || stopped) return;
    running = true;
    try {
      await collectCapacityCycle({
        sqlite,
        readInventory,
        clock,
        stopped: () => stopped,
        attempted,
      });
    } finally {
      running = false;
    }
  }
  function start(onError: () => void) {
    if (timer) return;
    stopped = false;
    const run = () => void tick().catch(onError);
    timer = setInterval(run, 60_000);
    timer.unref();
    run();
  }
  function stop() {
    stopped = true;
    if (timer) clearInterval(timer);
    timer = undefined;
  }
  return { tick, start, stop };
}
