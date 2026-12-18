/** How often the figures are read while the server answers. */
export const REFRESH_MS = 30_000;
/** A read that takes longer than this counts as failed. */
export const READ_TIMEOUT_MS = 20_000;
/** Older than this, the figures no longer say how things are. */
export const STALE_MS = 90_000;

/** 5, 10, 20, 40, then 60 seconds: quick after a blip, gentle with a server that is down. */
export const retryDelay = (failures: number) => Math.min(60_000, 5000 * 2 ** (failures - 1));

const within = <T>(promise: Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('timeout')), ms);
    void promise.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });

type Handlers<T> = { read: () => Promise<T>; done: (value: T) => void; failed: () => void };

/**
 * Reads now and then again, one at a time, backing off while it fails. A hidden page waits; coming
 * back to it, or the network returning, reads at once. Returns what stops it all.
 */
export function keepReading<T>({ read, done, failed }: Handlers<T>): () => void {
  let stopped = false;
  let reading = false;
  let failures = 0;
  let timer: number | undefined;
  const run = async () => {
    window.clearTimeout(timer);
    if (stopped || reading || document.visibilityState === 'hidden') return;
    reading = true;
    try {
      const value = await within(read(), READ_TIMEOUT_MS);
      if (stopped) return;
      failures = 0;
      done(value);
    } catch {
      if (stopped) return;
      failures++;
      failed();
    } finally {
      reading = false;
    }
    timer = window.setTimeout(
      () => {
        void run();
      },
      failures ? retryDelay(failures) : REFRESH_MS,
    );
  };
  const wake = () => void run();
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  window.addEventListener('offline', failed);
  wake();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('online', wake);
    window.removeEventListener('offline', failed);
  };
}
