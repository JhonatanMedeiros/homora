import type { DeviceSource } from '@homora/contracts';

/**
 * The first reading starts when consent is given and finishes after the answer to it, so a source
 * still waiting is asked again soon. After that the collection is once a minute.
 */
export const sourcePollMs = (data: { sources: readonly DeviceSource[] } | undefined) =>
  data?.sources.some((source) => source.individual && source.collects && !source.collection)
    ? 3_000
    : 30_000;
