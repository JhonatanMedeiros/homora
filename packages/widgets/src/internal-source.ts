import { dockerStateSource } from './docker-state.js';
import type { WidgetSource } from './index.js';
import { monitoringSources } from './monitoring.js';

const internalSources: readonly WidgetSource[] = [
  ...Object.values(monitoringSources),
  dockerStateSource,
];

/** Host-owned sources need no connection binding. */
export function isInternalSource(source: WidgetSource | null): boolean {
  return (
    source !== null &&
    internalSources.some(
      (candidate) => candidate.contract === source.contract && candidate.version === source.version,
    )
  );
}
