import { useEffect, useState } from 'react';
import { health } from '@homora/contracts';
import { api, ApiError } from '@/lib/api-client';

type BuildVersion = { version: string; releaseTag: string | null; commit: string | null };

function parseBuildVersion(value: unknown): BuildVersion | null {
  if (!value || typeof value !== 'object') return null;
  const { version, releaseTag, commit } = value as Record<string, unknown>;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version))
    return null;
  return {
    version,
    releaseTag: releaseTag === `v${version}` ? releaseTag : null,
    commit:
      typeof commit === 'string' && /^[a-f0-9]{7,64}$/iu.test(commit) ? commit.slice(0, 7) : null,
  };
}

export function useBuildVersion() {
  const [build, setBuild] = useState<BuildVersion | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    // Health also returns a useful build identity when it reports a 503.
    api
      .request(health, { signal: controller.signal })
      .catch((error: unknown) => (error instanceof ApiError ? error.body : undefined))
      .then((value: unknown) => setBuild(parseBuildVersion(value)))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return build;
}

export function releaseUrl(tag: string) {
  return `https://github.com/JhonatanMedeiros/homora/releases/tag/${tag}`;
}
