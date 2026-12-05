export class IntegrationInvalidatedError extends Error {
  readonly code = 'integration-changed' as const;
  constructor() {
    super('The configuration changed during the query. Refresh and try again.');
  }
}

/** One cache per configured instance. Failed requests are never cached. */
export function createObservationCache<Data>(ttlMs: number, now: () => number = Date.now) {
  let generation = 0;
  let cached: { data: Data; checkedAt: string; expires: number } | undefined;
  let pending: Promise<{ data: Data; checkedAt: string }> | undefined;
  return {
    invalidate() {
      generation++;
      cached = undefined;
      pending = undefined;
    },
    async collect(fetchData: () => Promise<Data>, force = false) {
      if (force) cached = undefined;
      if (!force && cached && cached.expires > now())
        return { data: cached.data, checkedAt: cached.checkedAt };
      if (pending) return pending;
      const currentGeneration = generation;
      const request = (async () => {
        const data = await fetchData();
        if (currentGeneration !== generation) throw new IntegrationInvalidatedError();
        const timestamp = now();
        const result = { data, checkedAt: new Date(timestamp).toISOString() };
        cached = { ...result, expires: timestamp + ttlMs };
        return result;
      })();
      pending = request;
      try {
        return await request;
      } finally {
        if (pending === request) pending = undefined;
      }
    },
  };
}
