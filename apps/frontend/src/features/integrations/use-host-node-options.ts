import { useEffect, useState } from 'react';
import { isRecord } from '@homora/utils';
import { readConnection } from '@/lib/connection-reading';

/** Loads node names from a host-inventory connection; 'failed' enables the editable text fallback. */
export function useHostNodeOptions(connectionId: number) {
  const [names, setNames] = useState<string[] | 'failed'>([]);
  useEffect(() => {
    const controller = new AbortController();
    readConnection(connectionId, controller.signal, 'guests')
      .then(({ data }) => {
        if (controller.signal.aborted) return null;
        const nodes = isRecord(data) ? data.nodes : undefined;
        if (!Array.isArray(nodes)) return setNames('failed');
        setNames(
          nodes
            .map((node: unknown) => (isRecord(node) ? node.name : undefined))
            .filter((name): name is string => typeof name === 'string'),
        );
        return null;
      })
      .catch(() => {
        if (!controller.signal.aborted) setNames('failed');
      });
    return () => controller.abort();
  }, [connectionId]);
  return names;
}
