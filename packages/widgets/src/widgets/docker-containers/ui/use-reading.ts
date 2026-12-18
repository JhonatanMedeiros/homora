import { useEffect, useState } from 'react';
import { dockerStateSource, type DockerStateReading } from '../../../docker-state.js';
import type { WidgetHost } from '../../../ui/host.js';
import type { DockerContainersConfig } from '../definition.js';

export const DOCKER_REFRESH_MS = 60_000;

export type DockerReading =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: DockerStateReading; outdated: boolean };

export function isDockerStateReading(value: unknown): value is DockerStateReading {
  const data = value as Partial<DockerStateReading> | null;
  return (
    !!data &&
    typeof data === 'object' &&
    typeof data.source?.status === 'string' &&
    Array.isArray(data.sources) &&
    Array.isArray(data.attention?.items) &&
    Array.isArray(data.inactive?.items)
  );
}

/** Polls one source. A failed refresh keeps the last current reading, marked as outdated. */
export function useDockerReading(
  { source, limit }: DockerContainersConfig,
  read: WidgetHost['readSource'],
): DockerReading {
  const key = JSON.stringify([source, limit]);
  const [state, setState] = useState<{ key: string; reading: DockerReading }>();
  useEffect(() => {
    if (!read) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let good: DockerStateReading | undefined;
    const load = async () => {
      let reading: DockerReading;
      try {
        const data = await read<unknown>(
          dockerStateSource.contract,
          { source, limit },
          controller.signal,
        );
        if (!isDockerStateReading(data)) throw new Error('invalid');
        if (data.source.status === 'current') good = data;
        // A source turned off or removed must not keep showing its containers.
        else if (data.source.status !== 'unavailable') good = undefined;
        reading =
          data.source.status === 'unavailable' && good
            ? { status: 'ready', data: good, outdated: true }
            : { status: 'ready', data, outdated: false };
      } catch {
        reading = good ? { status: 'ready', data: good, outdated: true } : { status: 'error' };
      }
      if (controller.signal.aborted) return;
      setState({ key, reading });
      timer = setTimeout(() => {
        void load();
      }, DOCKER_REFRESH_MS);
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [key, source, limit, read]);
  if (!read) return { status: 'error' };
  return state?.key === key ? state.reading : { status: 'loading' };
}
